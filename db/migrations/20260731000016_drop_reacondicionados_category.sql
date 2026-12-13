-- Reacondicionado es condición (products.condition = refurbished), no categoría.
-- Cualquier producto legado debe reclasificarse antes de borrar la fila.

UPDATE public.products
SET category = 'portatiles',
    condition = 'refurbished'
WHERE category = 'reacondicionados';

DELETE FROM public.categories
WHERE slug = 'reacondicionados';
