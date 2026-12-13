-- Precio de compra interno. No se proyecta a vitrina.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS cost_cop integer;

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_cost_cop_nonneg;

ALTER TABLE public.products
  ADD CONSTRAINT products_cost_cop_nonneg
  CHECK (cost_cop IS NULL OR cost_cop >= 0);

COMMENT ON COLUMN public.products.cost_cop IS
  'Costo / precio de compra en COP. Solo panel ops; nunca vitrina.';
