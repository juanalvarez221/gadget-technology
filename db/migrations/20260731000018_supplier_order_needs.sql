-- Smart inventory: sell with stock OR order from supplier.
-- Additive. Does not drop existing inventory_levels / web_pending.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS supplier_orderable boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.products.supplier_orderable IS
  'If true, checkout stays open when bodega sellable is 0: the shortfall is a supplier purchase.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'supplier_need_status'
  ) THEN
    CREATE TYPE public.supplier_need_status AS ENUM (
      'open',
      'ordered',
      'received',
      'cancelled'
    );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.supplier_order_needs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id uuid REFERENCES public.order_items(id) ON DELETE SET NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  status public.supplier_need_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  ordered_at timestamptz,
  received_at timestamptz,
  notes text,
  CONSTRAINT supplier_order_needs_open_chk CHECK (
    (status = 'open' AND ordered_at IS NULL AND received_at IS NULL)
    OR status <> 'open'
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS supplier_order_needs_item_uidx
  ON public.supplier_order_needs (order_item_id)
  WHERE order_item_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS supplier_order_needs_open_idx
  ON public.supplier_order_needs (created_at)
  WHERE status = 'open';

CREATE INDEX IF NOT EXISTS supplier_order_needs_order_idx
  ON public.supplier_order_needs (order_id);

CREATE INDEX IF NOT EXISTS supplier_order_needs_product_idx
  ON public.supplier_order_needs (product_id)
  WHERE status IN ('open', 'ordered');

COMMENT ON TABLE public.supplier_order_needs IS
  'Shortfall vs bodega sellable: ops must purchase from supplier to complete the web order.';

-- Partial reserve: take what bodega can cover; supplier_orderable covers the rest.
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
  from_stock integer;
  orderable boolean;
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
    PERFORM 1
    FROM public.inventory_levels
    WHERE product_id = line.product_id
    FOR UPDATE;

    SELECT coalesce(p.supplier_orderable, true)
    INTO orderable
    FROM public.products p
    WHERE p.id = line.product_id;

    IF orderable IS NULL THEN
      orderable := true;
    END IF;

    sellable := coalesce(public.inventory_sellable_qty(line.product_id), 0);
    from_stock := least(line.quantity, greatest(sellable, 0));

    IF from_stock < line.quantity AND NOT orderable THEN
      RAISE EXCEPTION 'insufficient_stock' USING ERRCODE = 'check_violation';
    END IF;

    IF from_stock <= 0 THEN
      CONTINUE;
    END IF;

    UPDATE public.inventory_levels il
    SET reserved = il.reserved + from_stock,
        updated_at = now()
    WHERE il.product_id = line.product_id
      AND il.on_hand >= il.reserved + from_stock;

    IF NOT FOUND THEN
      UPDATE public.inventory_levels il
      SET on_hand = greatest(il.on_hand, il.eleventa_on_hand),
          reserved = il.reserved + from_stock,
          updated_at = now()
      WHERE il.product_id = line.product_id
        AND greatest(il.on_hand, il.eleventa_on_hand) >= il.reserved + from_stock;

      IF NOT FOUND THEN
        IF orderable THEN
          CONTINUE;
        END IF;
        RAISE EXCEPTION 'insufficient_stock' USING ERRCODE = 'check_violation';
      END IF;
    END IF;

    INSERT INTO public.inventory_reservations (order_id, product_id, quantity, expires_at)
    VALUES (p_order_id, line.product_id, from_stock, expires);
  END LOOP;

  RETURN true;
EXCEPTION
  WHEN check_violation THEN
    RETURN false;
END;
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.supplier_order_needs TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_inventory(uuid, integer) TO service_role;
