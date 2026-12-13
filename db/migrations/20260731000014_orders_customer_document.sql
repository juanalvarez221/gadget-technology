-- Additive: documento de identidad del comprador (cédula) para reconocer clientes recurrentes.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_document text;

COMMENT ON COLUMN public.orders.customer_document IS
  'Documento normalizado (solo dígitos). Identidad del comprador para checkout recurrente.';

CREATE INDEX IF NOT EXISTS orders_customer_document_idx
  ON public.orders (customer_document)
  WHERE customer_document IS NOT NULL AND customer_document <> '';
