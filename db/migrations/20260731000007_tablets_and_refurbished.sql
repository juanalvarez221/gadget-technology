-- Extend catalog taxonomy: tablets + refurbished PCs, and product condition.
-- Additive only (ALTER TYPE ADD VALUE + new column).

ALTER TYPE public.product_category ADD VALUE IF NOT EXISTS 'tablets';
ALTER TYPE public.product_category ADD VALUE IF NOT EXISTS 'reacondicionados';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'product_condition'
  ) THEN
    CREATE TYPE public.product_condition AS ENUM ('new', 'refurbished');
  END IF;
END
$$;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS condition public.product_condition NOT NULL DEFAULT 'new';

COMMENT ON COLUMN public.products.condition IS
  'new = equipo nuevo; refurbished = reacondicionado / 2da en muy buen estado (revisado).';

CREATE INDEX IF NOT EXISTS products_condition_status_idx
  ON public.products (condition, status);

-- Align store policy copy with refurbished + tablets offering.
INSERT INTO public.store_policies (key, title, body)
VALUES
  (
    'refurbished',
    'Equipos reacondicionados',
    'Vendemos computadores de segunda en muy buen estado: revisados, listos para uso diario. Condición y garantía se confirman en la ficha y al cerrar por WhatsApp.'
  ),
  (
    'tablets',
    'Tablets',
    'También comercializamos tablets. El Inspector ayuda a elegir según uso (estudio, trabajo, multimedia) y presupuesto.'
  )
ON CONFLICT (key) DO UPDATE
SET title = EXCLUDED.title,
    body = EXCLUDED.body,
    updated_at = now();
