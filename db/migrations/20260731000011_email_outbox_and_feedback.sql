-- Transactional email outbox + post-sale feedback (additive).

CREATE TABLE IF NOT EXISTS public.email_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key text NOT NULL,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  template text NOT NULL,
  to_email text NOT NULL,
  subject text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  provider_message_id text,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  CONSTRAINT email_outbox_dedupe_key_key UNIQUE (dedupe_key)
);

CREATE INDEX IF NOT EXISTS email_outbox_order_created_idx
  ON public.email_outbox (order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.order_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  token text NOT NULL,
  score smallint CHECK (score IS NULL OR (score >= 1 AND score <= 5)),
  comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  CONSTRAINT order_feedback_order_id_key UNIQUE (order_id),
  CONSTRAINT order_feedback_token_key UNIQUE (token)
);

CREATE INDEX IF NOT EXISTS order_feedback_submitted_idx
  ON public.order_feedback (submitted_at DESC)
  WHERE submitted_at IS NOT NULL;

ALTER TABLE public.email_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY email_outbox_admin_read ON public.email_outbox
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY order_feedback_admin_read ON public.order_feedback
  FOR SELECT TO authenticated
  USING (public.is_admin());

GRANT SELECT, INSERT, UPDATE ON public.email_outbox TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.order_feedback TO service_role;
GRANT SELECT ON public.email_outbox TO authenticated;
GRANT SELECT ON public.order_feedback TO authenticated;
