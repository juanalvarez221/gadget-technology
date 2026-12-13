-- Eleventa mirror + web pending ledger (Phase A)
-- sellable = eleventa_on_hand - open_pending - reserved

ALTER TABLE public.inventory_levels
  ADD COLUMN IF NOT EXISTS eleventa_on_hand integer NOT NULL DEFAULT 0
    CHECK (eleventa_on_hand >= 0),
  ADD COLUMN IF NOT EXISTS eleventa_synced_at timestamptz;

COMMENT ON COLUMN public.inventory_levels.eleventa_on_hand IS
  'Last known physical stock from Eleventa (or seeded from on_hand in local mode).';
COMMENT ON COLUMN public.inventory_levels.eleventa_synced_at IS
  'When eleventa_on_hand was last updated from sync or local seed.';

-- Seed mirror from existing local stock
UPDATE public.inventory_levels
SET eleventa_on_hand = on_hand,
    eleventa_synced_at = coalesce(eleventa_synced_at, now())
WHERE eleventa_on_hand = 0 AND on_hand > 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'inventory_web_pending_status'
  ) THEN
    CREATE TYPE public.inventory_web_pending_status AS ENUM (
      'open',
      'matched',
      'cancelled'
    );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.inventory_web_pending (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id uuid REFERENCES public.order_items(id) ON DELETE SET NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  status public.inventory_web_pending_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  matched_at timestamptz,
  matched_eleventa_on_hand integer,
  notes text,
  CONSTRAINT inventory_web_pending_matched_chk CHECK (
    (status = 'open' AND matched_at IS NULL)
    OR (status <> 'open')
  )
);

CREATE INDEX IF NOT EXISTS inventory_web_pending_open_product_idx
  ON public.inventory_web_pending (product_id)
  WHERE status = 'open';

CREATE INDEX IF NOT EXISTS inventory_web_pending_open_created_idx
  ON public.inventory_web_pending (created_at)
  WHERE status = 'open';

CREATE INDEX IF NOT EXISTS inventory_web_pending_order_idx
  ON public.inventory_web_pending (order_id);

COMMENT ON TABLE public.inventory_web_pending IS
  'Web sales not yet reflected in Eleventa. sellable subtracts open qty.';

-- Open pending qty helper
CREATE OR REPLACE FUNCTION public.inventory_open_pending_qty(p_product_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT coalesce(sum(quantity), 0)::integer
  FROM public.inventory_web_pending
  WHERE product_id = p_product_id
    AND status = 'open';
$$;

-- Sellable units for a product
CREATE OR REPLACE FUNCTION public.inventory_sellable_qty(p_product_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT greatest(
    0,
    coalesce(il.eleventa_on_hand, 0)
      - public.inventory_open_pending_qty(p_product_id)
      - coalesce(il.reserved, 0)
  )::integer
  FROM public.inventory_levels il
  WHERE il.product_id = p_product_id;
$$;

-- Reserve against Eleventa sellable (eleventa - pending - reserved)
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
  sellable integer;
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
    -- Lock row
    PERFORM 1
    FROM public.inventory_levels
    WHERE product_id = line.product_id
    FOR UPDATE;

    sellable := public.inventory_sellable_qty(line.product_id);
    IF sellable IS NULL OR sellable < line.quantity THEN
      RAISE EXCEPTION 'insufficient_stock' USING ERRCODE = 'check_violation';
    END IF;

    UPDATE public.inventory_levels il
    SET reserved = il.reserved + line.quantity,
        updated_at = now()
    WHERE il.product_id = line.product_id
      AND il.on_hand >= il.reserved + line.quantity;

    -- If on_hand mirror is behind eleventa, allow reserved up to on_hand ceiling
    -- by lifting on_hand to eleventa_on_hand when needed (local seed / sync lag).
    IF NOT FOUND THEN
      UPDATE public.inventory_levels il
      SET on_hand = greatest(il.on_hand, il.eleventa_on_hand),
          reserved = il.reserved + line.quantity,
          updated_at = now()
      WHERE il.product_id = line.product_id
        AND greatest(il.on_hand, il.eleventa_on_hand) >= il.reserved + line.quantity;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'insufficient_stock' USING ERRCODE = 'check_violation';
      END IF;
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

-- Eleventa mode commit: drop reserved only; app inserts web_pending
CREATE OR REPLACE FUNCTION public.commit_inventory_reservations_hold_only(p_order_id uuid)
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
      reserved = greatest(reserved - line.quantity, 0),
      updated_at = now()
    WHERE product_id = line.product_id
      AND reserved >= line.quantity;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'commit_hold_only_failed for product %', line.product_id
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

-- Keep classic commit for local mode (also mirrors eleventa_on_hand down)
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
      eleventa_on_hand = greatest(eleventa_on_hand - line.quantity, 0),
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

REVOKE ALL ON FUNCTION public.inventory_open_pending_qty(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.inventory_sellable_qty(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.commit_inventory_reservations_hold_only(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.inventory_open_pending_qty(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.inventory_sellable_qty(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.commit_inventory_reservations_hold_only(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_inventory(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.commit_inventory_reservations(uuid) TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.inventory_web_pending
  TO anon, authenticated, service_role;
