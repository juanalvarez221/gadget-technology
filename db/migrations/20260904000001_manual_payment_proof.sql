-- Comprobante de verificación manual (transferencia / Nequi).
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS proof_url text;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS proof_uploaded_at timestamptz;

COMMENT ON COLUMN public.payments.proof_url IS
  'URL relativa del comprobante subido (provider=manual). Solo ops.';
COMMENT ON COLUMN public.payments.proof_uploaded_at IS
  'Momento en que el cliente adjuntó el comprobante.';
