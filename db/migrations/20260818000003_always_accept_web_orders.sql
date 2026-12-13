-- Storefront never rejects a web order for stock.
-- Bodega covers what it can; the rest is supplier_order_needs (ops).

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

    sellable := coalesce(public.inventory_sellable_qty(line.product_id), 0);
    from_stock := least(line.quantity, greatest(sellable, 0));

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
        CONTINUE;
      END IF;
    END IF;

    INSERT INTO public.inventory_reservations (order_id, product_id, quantity, expires_at)
    VALUES (p_order_id, line.product_id, from_stock, expires);
  END LOOP;

  RETURN true;
END;
$$;

COMMENT ON FUNCTION public.reserve_inventory(uuid, integer) IS
  'Partial reserve from bodega. Always succeeds: uncovered qty is a supplier_order_need.';

GRANT EXECUTE ON FUNCTION public.reserve_inventory(uuid, integer) TO service_role;
