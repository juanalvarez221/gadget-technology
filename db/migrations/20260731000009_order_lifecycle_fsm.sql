-- Fulfillment FSM: confirmed → preparing → shipped → delivered
-- Legacy `paid` / `fulfilled` remain in the enum for history; data is normalized.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS preparing_at timestamptz,
  ADD COLUMN IF NOT EXISTS shipped_at timestamptz,
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz,
  ADD COLUMN IF NOT EXISTS survey_sent_at timestamptz;

-- Normalize existing rows onto the customer journey names.
UPDATE public.orders
SET status = 'confirmed'::public.order_status,
    confirmed_at = coalesce(confirmed_at, paid_at, updated_at, created_at),
    updated_at = now()
WHERE status = 'paid'::public.order_status;

UPDATE public.orders
SET status = 'delivered'::public.order_status,
    delivered_at = coalesce(delivered_at, fulfilled_at, updated_at, created_at),
    fulfilled_at = coalesce(fulfilled_at, delivered_at, updated_at, created_at),
    updated_at = now()
WHERE status = 'fulfilled'::public.order_status;

UPDATE public.orders
SET confirmed_at = coalesce(confirmed_at, paid_at)
WHERE status IN (
  'confirmed'::public.order_status,
  'preparing'::public.order_status,
  'shipped'::public.order_status,
  'delivered'::public.order_status
)
  AND confirmed_at IS NULL
  AND paid_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.is_valid_order_transition(
  p_from public.order_status,
  p_to public.order_status
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_from IS NULL THEN true
    WHEN p_from = p_to THEN true

    -- Intake
    WHEN p_from = 'draft' AND p_to IN ('pending_payment', 'cancelled') THEN true
    WHEN p_from = 'pending_payment' AND p_to IN ('confirmed', 'paid', 'cancelled') THEN true

    -- Happy path (and legacy aliases)
    WHEN p_from = 'paid' AND p_to IN (
      'confirmed', 'preparing', 'fulfilled', 'refunded', 'cancelled'
    ) THEN true
    WHEN p_from = 'confirmed' AND p_to IN (
      'preparing', 'refunded', 'cancelled'
    ) THEN true
    WHEN p_from = 'preparing' AND p_to IN (
      'shipped', 'refunded', 'cancelled'
    ) THEN true
    WHEN p_from = 'shipped' AND p_to IN (
      'delivered', 'refunded', 'cancelled'
    ) THEN true
    WHEN p_from = 'delivered' AND p_to IN ('refunded') THEN true
    WHEN p_from = 'fulfilled' AND p_to IN ('delivered', 'refunded') THEN true

    ELSE false
  END;
$$;

CREATE OR REPLACE FUNCTION public.transition_order_status(
  p_order_id uuid,
  p_to public.order_status,
  p_reason text DEFAULT NULL,
  p_actor text DEFAULT 'system'
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_status public.order_status;
  next_status public.order_status;
BEGIN
  SELECT status INTO current_status
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Normalize legacy aliases to the customer journey.
  next_status := CASE p_to
    WHEN 'paid' THEN 'confirmed'::public.order_status
    WHEN 'fulfilled' THEN 'delivered'::public.order_status
    ELSE p_to
  END;

  IF current_status = next_status THEN
    RETURN true;
  END IF;

  IF NOT public.is_valid_order_transition(current_status, next_status) THEN
    RAISE EXCEPTION 'invalid_order_transition: % -> %', current_status, next_status
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.orders
  SET
    status = next_status,
    updated_at = now(),
    paid_at = CASE
      WHEN next_status = 'confirmed' THEN coalesce(paid_at, now())
      ELSE paid_at
    END,
    confirmed_at = CASE
      WHEN next_status = 'confirmed' THEN coalesce(confirmed_at, now())
      ELSE confirmed_at
    END,
    preparing_at = CASE
      WHEN next_status = 'preparing' THEN coalesce(preparing_at, now())
      ELSE preparing_at
    END,
    shipped_at = CASE
      WHEN next_status = 'shipped' THEN coalesce(shipped_at, now())
      ELSE shipped_at
    END,
    delivered_at = CASE
      WHEN next_status = 'delivered' THEN coalesce(delivered_at, now())
      ELSE delivered_at
    END,
    fulfilled_at = CASE
      WHEN next_status = 'delivered' THEN coalesce(fulfilled_at, now())
      ELSE fulfilled_at
    END,
    cancelled_at = CASE
      WHEN next_status = 'cancelled' THEN coalesce(cancelled_at, now())
      ELSE cancelled_at
    END,
    refunded_at = CASE
      WHEN next_status = 'refunded' THEN coalesce(refunded_at, now())
      ELSE refunded_at
    END
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, reason, actor)
  VALUES (p_order_id, current_status, next_status, p_reason, coalesce(p_actor, 'system'));

  RETURN true;
END;
$$;

-- Revenue statuses for ETL: anything after commercial confirmation.
CREATE OR REPLACE FUNCTION public.order_counts_as_revenue(p_status public.order_status)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT p_status IN (
    'paid',
    'confirmed',
    'preparing',
    'shipped',
    'delivered',
    'fulfilled',
    'refunded'
  );
$$;

REVOKE ALL ON FUNCTION public.order_counts_as_revenue(public.order_status) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.order_counts_as_revenue(public.order_status) TO authenticated, service_role;
