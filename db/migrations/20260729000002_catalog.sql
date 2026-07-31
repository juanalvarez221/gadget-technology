-- Catalog domain
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  icon text,
  description text,
  insight text,
  cover_image text,
  cover_image_hover text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  sku text UNIQUE,
  name text NOT NULL,
  brand text NOT NULL,
  category public.product_category NOT NULL,
  usage_profile public.usage_profile NOT NULL DEFAULT 'general',
  certainty public.product_certainty NOT NULL DEFAULT 'medio',
  certainty_profile text NOT NULL DEFAULT '',
  verdict text NOT NULL DEFAULT '',
  variant public.product_variant NOT NULL DEFAULT 'standard',
  status public.product_status NOT NULL DEFAULT 'active',
  for_who text[] NOT NULL DEFAULT '{}',
  not_for_who text[] NOT NULL DEFAULT '{}',
  specs_highlight text[] NOT NULL DEFAULT '{}',
  filter_specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.product_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  amount_cop integer NOT NULL CHECK (amount_cop >= 0),
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_to IS NULL OR valid_to > valid_from)
);

-- Prevent overlapping price windows per product (GiST exclusion)
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

ALTER TABLE public.product_prices
  ADD CONSTRAINT product_prices_no_overlap
  EXCLUDE USING gist (
    product_id WITH =,
    tstzrange(valid_from, COALESCE(valid_to, 'infinity'::timestamptz), '[)') WITH &&
  );

CREATE TABLE public.inventory_levels (
  product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE RESTRICT,
  on_hand integer NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved integer NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (reserved <= on_hand)
);

CREATE TABLE public.product_relations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  target_product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  kind public.relation_kind NOT NULL DEFAULT 'compatible',
  reason text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, target_product_id, kind)
);

CREATE TABLE public.store_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX products_slug_idx ON public.products (slug);
CREATE INDEX products_category_status_idx ON public.products (category, status);
CREATE INDEX product_prices_product_valid_from_idx ON public.product_prices (product_id, valid_from DESC);
CREATE INDEX inventory_levels_product_id_idx ON public.inventory_levels (product_id);
CREATE INDEX product_images_product_id_idx ON public.product_images (product_id);
CREATE INDEX product_relations_product_id_idx ON public.product_relations (product_id);
CREATE INDEX products_filter_specs_gin_idx ON public.products USING gin (filter_specs);
