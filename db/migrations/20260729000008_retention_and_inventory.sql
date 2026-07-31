-- Phase 6 retention + Phase 7 inventory reservation helpers.
-- Additive only: new functions and indexes, no column/table drops.

CREATE INDEX IF NOT EXISTS chat_sessions_last_message_at_idx
  ON public.chat_sessions (last_message_at DESC NULLS LAST);

-- Deletes chat sessions with no activity inside the retention window.
-- chat_messages / chat_state cascade from chat_sessions (ADR-007).
CREATE OR REPLACE FUNCTION public.purge_expired_chat_data(p_retention_days integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted integer;
BEGIN
  IF p_retention_days IS NULL OR p_retention_days < 1 THEN
    RAISE EXCEPTION 'p_retention_days must be >= 1';
  END IF;

  WITH removed AS (
    DELETE FROM public.chat_sessions s
    WHERE COALESCE(s.last_message_at, s.created_at)
          < now() - make_interval(days => p_retention_days)
    RETURNING 1
  )
  SELECT count(*) INTO deleted FROM removed;

  RETURN deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_chat_data(integer) FROM PUBLIC;

-- Reserves stock for every line of an order. Returns false (and reserves
-- nothing) when any line lacks available stock, so the caller can decline.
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
BEGIN
  IF p_ttl_minutes IS NULL OR p_ttl_minutes < 1 THEN
    RAISE EXCEPTION 'p_ttl_minutes must be >= 1';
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
    SET reserved = il.reserved + line.quantity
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

REVOKE ALL ON FUNCTION public.reserve_inventory(uuid, integer) FROM PUBLIC;

-- Releases every open reservation of an order (decline, expiry, cancellation).
CREATE OR REPLACE FUNCTION public.release_inventory_reservations(p_order_id uuid)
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
    WHERE order_id = p_order_id
      AND released_at IS NULL
    FOR UPDATE
  LOOP
    UPDATE public.inventory_levels
    SET reserved = greatest(reserved - line.quantity, 0)
    WHERE product_id = line.product_id;

    UPDATE public.inventory_reservations
    SET released_at = now()
    WHERE id = line.id;

    released := released + 1;
  END LOOP;

  RETURN released;
END;
$$;

REVOKE ALL ON FUNCTION public.release_inventory_reservations(uuid) FROM PUBLIC;
