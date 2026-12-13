-- Coupons: purchase discounts never touch shipping. Free shipping is its own kind.

CREATE TYPE public.coupon_kind AS ENUM (
  'percent_off',
  'amount_off',
  'free_shipping'
);

CREATE TABLE public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  kind public.coupon_kind NOT NULL,
  percent_off integer,
  amount_off_cop integer,
  max_discount_cop integer,
  min_subtotal_cop integer NOT NULL DEFAULT 0
    CHECK (min_subtotal_cop >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  max_redemptions integer
    CHECK (max_redemptions IS NULL OR max_redemptions > 0),
  max_per_customer integer
    CHECK (max_per_customer IS NULL OR max_per_customer > 0),
  first_order_only boolean NOT NULL DEFAULT false,
  redeemed_count integer NOT NULL DEFAULT 0
    CHECK (redeemed_count >= 0),
  active boolean NOT NULL DEFAULT true,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coupons_code_format CHECK (code ~ '^[A-Z0-9][A-Z0-9-]{2,23}$'),
  CONSTRAINT coupons_code_unique UNIQUE (code),
  CONSTRAINT coupons_window CHECK (
    starts_at IS NULL OR ends_at IS NULL OR starts_at < ends_at
  ),
  CONSTRAINT coupons_kind_values CHECK (
    (
      kind = 'percent_off'
      AND percent_off BETWEEN 1 AND 100
      AND amount_off_cop IS NULL
    )
    OR (
      kind = 'amount_off'
      AND amount_off_cop > 0
      AND percent_off IS NULL
    )
    OR (
      kind = 'free_shipping'
      AND percent_off IS NULL
      AND amount_off_cop IS NULL
      AND max_discount_cop IS NULL
    )
  ),
  CONSTRAINT coupons_max_discount CHECK (
    max_discount_cop IS NULL OR max_discount_cop > 0
  )
);

CREATE TABLE public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  code text NOT NULL,
  customer_document text,
  discount_cop integer NOT NULL DEFAULT 0 CHECK (discount_cop >= 0),
  free_shipping boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coupon_redemptions_order_unique UNIQUE (order_id)
);

CREATE INDEX coupon_redemptions_coupon_id_idx
  ON public.coupon_redemptions (coupon_id);
CREATE INDEX coupon_redemptions_document_idx
  ON public.coupon_redemptions (customer_document);

ALTER TABLE public.orders
  ADD COLUMN merchandise_cop integer,
  ADD COLUMN discount_cop integer NOT NULL DEFAULT 0
    CHECK (discount_cop >= 0),
  ADD COLUMN free_shipping boolean NOT NULL DEFAULT false,
  ADD COLUMN coupon_id uuid REFERENCES public.coupons(id) ON DELETE SET NULL,
  ADD COLUMN coupon_code text;

UPDATE public.orders
  SET merchandise_cop = subtotal_cop
  WHERE merchandise_cop IS NULL;

ALTER TABLE public.orders
  ALTER COLUMN merchandise_cop SET DEFAULT 0,
  ALTER COLUMN merchandise_cop SET NOT NULL;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_discount_lte_merchandise
    CHECK (discount_cop <= merchandise_cop),
  ADD CONSTRAINT orders_payable_matches
    CHECK (subtotal_cop = merchandise_cop - discount_cop);

CREATE INDEX orders_coupon_id_idx
  ON public.orders (coupon_id)
  WHERE coupon_id IS NOT NULL;
