-- Allow admin-created categories without ALTER TYPE.
-- products.category becomes text FK → categories.slug.

ALTER TABLE public.products
  ALTER COLUMN category TYPE text
  USING category::text;

ALTER TABLE public.products
  ADD CONSTRAINT products_category_slug_fkey
  FOREIGN KEY (category) REFERENCES public.categories (slug)
  ON UPDATE CASCADE
  ON DELETE RESTRICT;

COMMENT ON COLUMN public.products.category IS
  'Slug FK to public.categories — dynamic; not a Postgres enum.';
