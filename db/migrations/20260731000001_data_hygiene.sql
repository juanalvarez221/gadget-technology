-- Data hygiene suite (professional retention / cleanup).
-- Additive only: functions + indexes. No DROP of live business data tables.

-- ---------------------------------------------------------------------------
-- Indexes that make purge predicates cheap
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idempotency_keys_expires_at_idx
  ON public.idempotency_keys (expires_at)
  WHERE expires_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS inventory_reservations_open_expires_idx
  ON public.inventory_reservations (expires_at)
  WHERE released_at IS NULL;

CREATE INDEX IF NOT EXISTS commercial_handoffs_created_at_idx
  ON public.commercial_handoffs (created_at DESC);

CREATE INDEX IF NOT EXISTS recommendation_events_created_at_idx
  ON public.recommendation_events (created_at DESC);

-- ---------------------------------------------------------------------------
-- 1. Release stock held by abandoned checkouts (R-18)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_expired_inventory_reservations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  released integer := 0;
  line record;
BEGIN
  FOR line IN
    SELECT id, product_id, quantity
    FROM public.inventory_reservations
    WHERE released_at IS NULL
      AND expires_at < now()
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.inventory_levels
    SET reserved = greatest(reserved - line.quantity, 0),
        updated_at = now()
    WHERE product_id = line.product_id;

    UPDATE public.inventory_reservations
    SET released_at = now()
    WHERE id = line.id;

    released := released + 1;
  END LOOP;

  RETURN released;
END;
$$;

REVOKE ALL ON FUNCTION public.release_expired_inventory_reservations() FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- 2. Idempotency key TTL
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.purge_expired_idempotency_keys()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted integer;
BEGIN
  WITH removed AS (
    DELETE FROM public.idempotency_keys
    WHERE expires_at IS NOT NULL
      AND expires_at < now()
    RETURNING 1
  )
  SELECT count(*) INTO deleted FROM removed;

  RETURN deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_idempotency_keys() FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- 3. AI / intent telemetry (no longer linked to a person after chat purge,
--    but still grows — keep a bounded operational window)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.purge_expired_ai_telemetry(p_retention_days integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted integer := 0;
  n integer;
BEGIN
  IF p_retention_days IS NULL OR p_retention_days < 1 THEN
    RAISE EXCEPTION 'p_retention_days must be >= 1';
  END IF;

  WITH removed AS (
    DELETE FROM public.ai_usage_events
    WHERE created_at < now() - make_interval(days => p_retention_days)
    RETURNING 1
  )
  SELECT count(*) INTO n FROM removed;
  deleted := deleted + n;

  WITH removed AS (
    DELETE FROM public.recommendation_events
    WHERE created_at < now() - make_interval(days => p_retention_days)
    RETURNING 1
  )
  SELECT count(*) INTO n FROM removed;
  deleted := deleted + n;

  WITH removed AS (
    DELETE FROM public.commercial_handoffs
    WHERE created_at < now() - make_interval(days => p_retention_days)
    RETURNING 1
  )
  SELECT count(*) INTO n FROM removed;
  deleted := deleted + n;

  RETURN deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_ai_telemetry(integer) FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- 4. Admin audit trail — longer window (accountability), still bounded
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.purge_expired_audit_logs(p_retention_days integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted integer;
BEGIN
  IF p_retention_days IS NULL OR p_retention_days < 30 THEN
    RAISE EXCEPTION 'p_retention_days must be >= 30';
  END IF;

  WITH removed AS (
    DELETE FROM public.audit_logs
    WHERE created_at < now() - make_interval(days => p_retention_days)
    RETURNING 1
  )
  SELECT count(*) INTO deleted FROM removed;

  RETURN deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_audit_logs(integer) FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- 5. Orchestrator — single RPC for the nightly cron
--    Orders / payments / catalog are NEVER deleted here.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.run_data_hygiene(
  p_chat_retention_days integer DEFAULT 90,
  p_ai_telemetry_retention_days integer DEFAULT 180,
  p_audit_retention_days integer DEFAULT 730
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  chat_deleted integer;
  reservations_released integer;
  idempotency_deleted integer;
  telemetry_deleted integer;
  audit_deleted integer;
BEGIN
  chat_deleted := public.purge_expired_chat_data(p_chat_retention_days);
  reservations_released := public.release_expired_inventory_reservations();
  idempotency_deleted := public.purge_expired_idempotency_keys();
  telemetry_deleted := public.purge_expired_ai_telemetry(p_ai_telemetry_retention_days);
  audit_deleted := public.purge_expired_audit_logs(p_audit_retention_days);

  RETURN jsonb_build_object(
    'ran_at', now(),
    'chat_sessions_deleted', chat_deleted,
    'inventory_reservations_released', reservations_released,
    'idempotency_keys_deleted', idempotency_deleted,
    'ai_telemetry_rows_deleted', telemetry_deleted,
    'audit_logs_deleted', audit_deleted
  );
END;
$$;

REVOKE ALL ON FUNCTION public.run_data_hygiene(integer, integer, integer) FROM PUBLIC;
