-- Recambios mal clasificados como portátil (nombre con ThinkPad/Latitude).
-- Reversible: UPDATE ... SET category = 'portatiles' WHERE slug LIKE 'bateria-%' (no recomendado).

UPDATE public.products
SET category = 'accesorios'
WHERE category = 'portatiles'
  AND (
    name ILIKE '%batería%'
    OR name ILIKE '%bateria%'
    OR name ILIKE '%battery%'
    OR name ILIKE '%cargador%'
    OR name ILIKE '%charger%'
  );
