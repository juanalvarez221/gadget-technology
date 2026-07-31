-- Shared helpers + updated_at triggers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_app_role(roles public.app_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role = ANY (roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.current_price(p_product_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
AS $$
  SELECT pp.amount_cop
  FROM public.product_prices pp
  WHERE pp.product_id = p_product_id
    AND pp.valid_from <= now()
    AND (pp.valid_to IS NULL OR pp.valid_to > now())
  ORDER BY pp.valid_from DESC
  LIMIT 1;
$$;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'categories',
    'products',
    'product_images',
    'product_prices',
    'store_policies',
    'profiles',
    'orders',
    'payments',
    'chat_sessions',
    'chat_state'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS set_updated_at ON public.%I; CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END $$;
