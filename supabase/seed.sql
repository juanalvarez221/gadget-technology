-- Minimal seed for store policies; catalog products are loaded via scripts/db/seed-catalog.mjs
INSERT INTO public.store_policies (key, title, body)
VALUES
  ('shipping', 'Envíos', 'Envíos nacionales Colombia. Medellín/área metro: 1–3 días hábiles. Otras ciudades: 3–8 días hábiles.'),
  ('warranty', 'Garantía', 'Garantía del fabricante en todos los equipos.'),
  ('payments', 'Pagos', 'Contraentrega (cobertura) o tarjeta vía pasarela. Pedidos se confirman por WhatsApp.'),
  ('support', 'Soporte', 'Incidencias de empaque/falla en primeras 48h: WhatsApp de la tienda.')
ON CONFLICT (key) DO UPDATE
SET title = EXCLUDED.title,
    body = EXCLUDED.body,
    updated_at = now();
