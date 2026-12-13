-- Envío cobrado por zona + revisión antifraude del comprobante de transferencia.
--
-- orders.subtotal_cop sigue siendo el monto a cobrar (productos − descuento + envío);
-- shipping_cop guarda la parte de flete para reportes y para el cliente.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipping_cop integer NOT NULL DEFAULT 0;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipping_zone text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_shipping_cop_nonneg'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_shipping_cop_nonneg CHECK (shipping_cop >= 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_shipping_zone_valid'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_shipping_zone_valid
      CHECK (shipping_zone IS NULL OR shipping_zone IN ('valle_aburra', 'national'));
  END IF;
END $$;

COMMENT ON COLUMN public.orders.shipping_cop IS
  'Flete cobrado en el pedido (0 si cupón de envío gratis). Incluido en subtotal_cop.';
COMMENT ON COLUMN public.orders.shipping_zone IS
  'valle_aburra (contraentrega disponible) | national (resto de Colombia).';

-- Comprobante: huella, intentos y resultado de la revisión humana.
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS proof_sha256 text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS proof_attempts integer NOT NULL DEFAULT 0;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS proof_rejected_at timestamptz;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS proof_rejection_reason text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS verified_amount_cop integer;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS bank_reference text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS verified_by text;

COMMENT ON COLUMN public.payments.proof_sha256 IS
  'SHA-256 del archivo subido. Detecta el mismo comprobante usado en otro pedido.';
COMMENT ON COLUMN public.payments.bank_reference IS
  'Número de aprobación / transacción que ops vio en el extracto bancario. Único por proveedor.';

CREATE INDEX IF NOT EXISTS payments_proof_sha256_idx
  ON public.payments (proof_sha256)
  WHERE proof_sha256 IS NOT NULL;

-- Una misma transferencia bancaria no puede respaldar dos pedidos.
CREATE UNIQUE INDEX IF NOT EXISTS payments_bank_reference_uidx
  ON public.payments (provider, lower(bank_reference))
  WHERE bank_reference IS NOT NULL;
