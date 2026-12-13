#!/usr/bin/env node
const res = await fetch("http://127.0.0.1:3000/");
const html = await res.text();
const checks = {
  status: res.status,
  categorias: /Categorías|Categorias/.test(html),
  portatiles: /Portátiles|portatiles/.test(html),
  tablets: /Tablets|tablets/.test(html),
  social: /Clientes reales|En el local/.test(html),
  advisor: /Inspector|Asesoría|Entender|Asesorar/.test(html),
  bestsellers: /Más vendidos|lo que más se vende/.test(html),
};
console.log(JSON.stringify(checks, null, 2));
if (checks.status !== 200 || !checks.categorias || !checks.social || !checks.advisor) {
  process.exit(1);
}
if (checks.bestsellers) {
  console.error("Expected BestSellers hidden when catalog empty");
  process.exit(1);
}
