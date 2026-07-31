-- Ensure cancel/decline release never touches committed sales.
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
      AND committed_at IS NULL
    FOR UPDATE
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

REVOKE ALL ON FUNCTION public.release_inventory_reservations(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_inventory_reservations(uuid) TO service_role;
