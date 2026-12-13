-- Abandoned / recoverable cart snapshots (additive).
-- Browser cart remains localStorage; this is the server-side trail for ops + recovery.

DO $$ BEGIN
  CREATE TYPE public.cart_snapshot_status AS ENUM (
    'active',
    'abandoned',
    'converted',
    'expired'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.cart_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- SHA-256 of opaque browser token (cookie). Dump-safe.
  opaque_token text NOT NULL UNIQUE,
  -- Opaque analytics keys (no PII).
  visitor_key text,
  session_key text,
  -- Catalog lines only: [{ "slug": "...", "qty": 1 }]
  lines jsonb NOT NULL DEFAULT '[]'::jsonb,
  line_count integer NOT NULL DEFAULT 0
    CHECK (line_count >= 0 AND line_count <= 40),
  item_count integer NOT NULL DEFAULT 0
    CHECK (item_count >= 0),
  -- Server-repriced estimate at last sync (never trust client totals).
  estimated_subtotal_cop bigint
    CHECK (estimated_subtotal_cop IS NULL OR estimated_subtotal_cop >= 0),
  currency text NOT NULL DEFAULT 'COP',
  -- Contact only after the shopper intentionally enters checkout contact.
  email text,
  phone text,
  customer_name text,
  checkout_step text
    CHECK (
      checkout_step IS NULL
      OR checkout_step IN ('cart', 'contact', 'delivery', 'payment')
    ),
  status public.cart_snapshot_status NOT NULL DEFAULT 'active',
  source text NOT NULL DEFAULT 'sync'
    CHECK (source IN ('sync', 'checkout', 'beacon', 'contact')),
  converted_order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  abandoned_at timestamptz,
  converted_at timestamptz
);

CREATE INDEX IF NOT EXISTS cart_snapshots_status_activity_idx
  ON public.cart_snapshots (status, last_activity_at DESC);

CREATE INDEX IF NOT EXISTS cart_snapshots_email_idx
  ON public.cart_snapshots (email)
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS cart_snapshots_abandoned_idx
  ON public.cart_snapshots (abandoned_at DESC)
  WHERE status = 'abandoned';

COMMENT ON TABLE public.cart_snapshots IS
  'Server trail of storefront carts for abandoned-cart ops. PII only after checkout contact.';

-- Mark stale active carts as abandoned (query-time helper for cron).
CREATE OR REPLACE FUNCTION public.mark_stale_cart_snapshots(p_idle_hours integer DEFAULT 2)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated integer;
BEGIN
  IF p_idle_hours IS NULL OR p_idle_hours < 1 THEN
    RAISE EXCEPTION 'p_idle_hours must be >= 1';
  END IF;

  WITH touched AS (
    UPDATE public.cart_snapshots
    SET status = 'abandoned',
        abandoned_at = COALESCE(abandoned_at, now()),
        updated_at = now()
    WHERE status = 'active'
      AND line_count > 0
      AND last_activity_at < now() - make_interval(hours => p_idle_hours)
    RETURNING 1
  )
  SELECT count(*) INTO updated FROM touched;

  RETURN updated;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_stale_cart_snapshots(integer) FROM PUBLIC;

-- Purge old snapshots (converted kept shorter too — operational, not ledger).
CREATE OR REPLACE FUNCTION public.purge_expired_cart_snapshots(p_retention_days integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted integer;
BEGIN
  IF p_retention_days IS NULL OR p_retention_days < 1 THEN
    RAISE EXCEPTION 'p_retention_days must be >= 1';
  END IF;

  WITH removed AS (
    DELETE FROM public.cart_snapshots
    WHERE COALESCE(last_activity_at, updated_at, created_at)
          < now() - make_interval(days => p_retention_days)
    RETURNING 1
  )
  SELECT count(*) INTO deleted FROM removed;

  RETURN deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_cart_snapshots(integer) FROM PUBLIC;
