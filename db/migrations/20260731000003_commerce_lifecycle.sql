-- Commerce lifecycle: status history, inventory commit, secure RPC grants, indexes.
-- Additive only.

-- ---------------------------------------------------------------------------
-- Order / payment lifecycle timestamps
-- ---------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS fulfilled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS refunded_at timestamptz;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS failed_at timestamptz;

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status public.order_status,
  to_status public.order_status NOT NULL,
  reason text,
  actor text NOT NULL DEFAULT 'system',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  from_status public.payment_status,
  to_status public.payment_status NOT NULL,
  reason text,
  actor text NOT NULL DEFAULT 'system',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_status_history_order_created_idx
  ON public.order_status_history (order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_status_history_payment_created_idx
  ON public.payment_status_history (payment_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status_created_idx
  ON public.orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS payments_status_created_idx
  ON public.payments (status, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_events_payment_id_idx
  ON public.payment_events (payment_id);
CREATE INDEX IF NOT EXISTS order_items_product_id_idx
  ON public.order_items (product_id);
CREATE INDEX IF NOT EXISTS inventory_reservations_product_id_idx
  ON public.inventory_reservations (product_id);

-- One open hold per order line product
CREATE UNIQUE INDEX IF NOT EXISTS inventory_reservations_open_order_product_uidx
  ON public.inventory_reservations (order_id, product_id)
  WHERE released_at IS NULL;

ALTER TABLE public.inventory_reservations
  ADD COLUMN IF NOT EXISTS committed_at timestamptz;

-- ---------------------------------------------------------------------------
-- Allowed order transitions (finite state machine)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_valid_order_transition(
  p_from public.order_status,
  p_to public.order_status
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_from IS NULL THEN true
    WHEN p_from = p_to THEN true
    WHEN p_from = 'draft' AND p_to IN ('pending_payment', 'cancelled') THEN true
    WHEN p_from = 'pending_payment' AND p_to IN ('paid', 'cancelled') THEN true
    WHEN p_from = 'paid' AND p_to IN ('fulfilled', 'refunded', 'cancelled') THEN true
    WHEN p_from = 'fulfilled' AND p_to IN ('refunded') THEN true
    ELSE false
  END;
$$;

CREATE OR REPLACE FUNCTION public.transition_order_status(
  p_order_id uuid,
  p_to public.order_status,
  p_reason text DEFAULT NULL,
  p_actor text DEFAULT 'system'
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_status public.order_status;
BEGIN
  SELECT status INTO current_status
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF NOT public.is_valid_order_transition(current_status, p_to) THEN
    RAISE EXCEPTION 'invalid_order_transition: % -> %', current_status, p_to
      USING ERRCODE = 'check_violation';
  END IF;

  IF current_status = p_to THEN
    RETURN true;
  END IF;

  UPDATE public.orders
  SET
    status = p_to,
    updated_at = now(),
    paid_at = CASE WHEN p_to = 'paid' THEN coalesce(paid_at, now()) ELSE paid_at END,
    fulfilled_at = CASE WHEN p_to = 'fulfilled' THEN coalesce(fulfilled_at, now()) ELSE fulfilled_at END,
    cancelled_at = CASE WHEN p_to = 'cancelled' THEN coalesce(cancelled_at, now()) ELSE cancelled_at END,
    refunded_at = CASE WHEN p_to = 'refunded' THEN coalesce(refunded_at, now()) ELSE refunded_at END
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, reason, actor)
  VALUES (p_order_id, current_status, p_to, p_reason, coalesce(p_actor, 'system'));

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.transition_payment_status(
  p_payment_id uuid,
  p_to public.payment_status,
  p_reason text DEFAULT NULL,
  p_actor text DEFAULT 'system',
  p_provider_transaction_id text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_status public.payment_status;
BEGIN
  SELECT status INTO current_status
  FROM public.payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF current_status = p_to THEN
    IF p_provider_transaction_id IS NOT NULL THEN
      UPDATE public.payments
      SET provider_transaction_id = coalesce(provider_transaction_id, p_provider_transaction_id),
          updated_at = now()
      WHERE id = p_payment_id;
    END IF;
    RETURN true;
  END IF;

  -- Terminal states do not regress except approved -> voided (refunds/voids).
  IF current_status IN ('declined', 'error') THEN
    RETURN true;
  END IF;
  IF current_status = 'voided' AND p_to <> 'voided' THEN
    RETURN true;
  END IF;
  IF current_status = 'approved' AND p_to NOT IN ('voided') THEN
    RETURN true;
  END IF;

  UPDATE public.payments
  SET
    status = p_to,
    updated_at = now(),
    provider_transaction_id = coalesce(p_provider_transaction_id, provider_transaction_id),
    approved_at = CASE WHEN p_to = 'approved' THEN coalesce(approved_at, now()) ELSE approved_at END,
    failed_at = CASE
      WHEN p_to IN ('declined', 'voided', 'error') THEN coalesce(failed_at, now())
      ELSE failed_at
    END
  WHERE id = p_payment_id;

  INSERT INTO public.payment_status_history (payment_id, from_status, to_status, reason, actor)
  VALUES (p_payment_id, current_status, p_to, p_reason, coalesce(p_actor, 'system'));

  RETURN true;
END;
$$;

-- ---------------------------------------------------------------------------
-- Idempotent reserve + commit sale
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reserve_inventory(
  p_order_id uuid,
  p_ttl_minutes integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  line record;
  expires timestamptz;
  open_count integer;
BEGIN
  IF p_ttl_minutes IS NULL OR p_ttl_minutes < 1 THEN
    RAISE EXCEPTION 'p_ttl_minutes must be >= 1';
  END IF;

  SELECT count(*) INTO open_count
  FROM public.inventory_reservations
  WHERE order_id = p_order_id
    AND released_at IS NULL
    AND committed_at IS NULL;

  IF open_count > 0 THEN
    RETURN true;
  END IF;

  expires := now() + make_interval(mins => p_ttl_minutes);

  FOR line IN
    SELECT oi.product_id, sum(oi.quantity)::integer AS quantity
    FROM public.order_items oi
    WHERE oi.order_id = p_order_id
      AND oi.product_id IS NOT NULL
    GROUP BY oi.product_id
  LOOP
    UPDATE public.inventory_levels il
    SET reserved = il.reserved + line.quantity,
        updated_at = now()
    WHERE il.product_id = line.product_id
      AND il.on_hand - il.reserved >= line.quantity;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'insufficient_stock' USING ERRCODE = 'check_violation';
    END IF;

    INSERT INTO public.inventory_reservations (order_id, product_id, quantity, expires_at)
    VALUES (p_order_id, line.product_id, line.quantity, expires);
  END LOOP;

  RETURN true;
EXCEPTION
  WHEN check_violation THEN
    RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.commit_inventory_reservations(p_order_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  committed integer := 0;
  line record;
BEGIN
  FOR line IN
    SELECT id, product_id, quantity
    FROM public.inventory_reservations
    WHERE order_id = p_order_id
      AND released_at IS NULL
      AND committed_at IS NULL
    FOR UPDATE
  LOOP
    UPDATE public.inventory_levels
    SET
      on_hand = on_hand - line.quantity,
      reserved = greatest(reserved - line.quantity, 0),
      updated_at = now()
    WHERE product_id = line.product_id
      AND on_hand >= line.quantity
      AND reserved >= line.quantity;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'commit_inventory_failed for product %', line.product_id
        USING ERRCODE = 'check_violation';
    END IF;

    UPDATE public.inventory_reservations
    SET committed_at = now(),
        released_at = now()
    WHERE id = line.id;

    committed := committed + 1;
  END LOOP;

  RETURN committed;
END;
$$;

-- TTL must not free stock for paid / fulfilled / refunded orders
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
    SELECT r.id, r.product_id, r.quantity
    FROM public.inventory_reservations r
    JOIN public.orders o ON o.id = r.order_id
    WHERE r.released_at IS NULL
      AND r.committed_at IS NULL
      AND r.expires_at < now()
      AND o.status NOT IN ('paid', 'fulfilled', 'refunded')
    FOR UPDATE OF r SKIP LOCKED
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

-- ---------------------------------------------------------------------------
-- RLS for history tables
-- ---------------------------------------------------------------------------
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY order_status_history_admin_read ON public.order_status_history
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY payment_status_history_admin_read ON public.payment_status_history
  FOR SELECT TO authenticated
  USING (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_status_history TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_status_history TO service_role;
GRANT SELECT ON public.order_status_history TO authenticated;
GRANT SELECT ON public.payment_status_history TO authenticated;

-- ---------------------------------------------------------------------------
-- Lock down SECURITY DEFINER RPCs (fix blanket EXECUTE from table_grants)
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.purge_expired_chat_data(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_inventory(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_inventory_reservations(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_expired_inventory_reservations() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purge_expired_idempotency_keys() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purge_expired_ai_telemetry(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purge_expired_audit_logs(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.run_data_hygiene(integer, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.commit_inventory_reservations(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.transition_order_status(uuid, public.order_status, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.transition_payment_status(uuid, public.payment_status, text, text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.purge_expired_chat_data(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_inventory(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_inventory_reservations(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_expired_inventory_reservations() TO service_role;
GRANT EXECUTE ON FUNCTION public.purge_expired_idempotency_keys() TO service_role;
GRANT EXECUTE ON FUNCTION public.purge_expired_ai_telemetry(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.purge_expired_audit_logs(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.run_data_hygiene(integer, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.commit_inventory_reservations(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.transition_order_status(uuid, public.order_status, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.transition_payment_status(uuid, public.payment_status, text, text, text) TO service_role;

-- RLS helpers remain callable for policy evaluation
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_app_role(public.app_role[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_valid_order_transition(public.order_status, public.order_status) TO authenticated, service_role;
