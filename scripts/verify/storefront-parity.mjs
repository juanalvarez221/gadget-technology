#!/usr/bin/env node
/**
 * Verifies production storefront with live catalog.
 * Run inside the app container: node /tmp/storefront-parity.mjs
 */
const BASE = process.env.VERIFY_BASE_URL ?? "http://127.0.0.1:3000";

const REQUIRED = [
  {
    name: "home-ok",
    path: "/",
    must: [
      "Categorías",
      "Portátiles",
      "Componentes",
      "Teclados",
      "Accesorios",
      "Energía",
      "Redes",
      "Tablets",
      "Clientes reales",
      "Inspector",
    ],
  },
  {
    name: "catalog-live",
    path: "/catalog",
    must: ["Catálogo", "Portátiles", "Teclados", "Accesorios"],
    mustNot: ["Inventario en camino"],
  },
  {
    name: "category-live",
    path: "/catalog/portatiles",
    must: ["Portátiles"],
    mustNot: ["Inventario en camino"],
  },
  { name: "advisor", path: "/advisor", must: ["Inspector"] },
  { name: "legal-datos", path: "/legal/datos", must: ["tratamiento de datos", "Volver"] },
  { name: "legal-pedidos", path: "/legal/pedidos", must: ["Política de pedidos", "Volver"] },
  { name: "contacto", path: "/contacto", must: ["Contacto", "Medellín"] },
];

async function check(item) {
  const res = await fetch(`${BASE}${item.path}`);
  const html = await res.text();
  const errors = [];
  if (res.status !== 200) errors.push(`status ${res.status}`);
  for (const needle of item.must ?? []) {
    if (!html.includes(needle)) errors.push(`missing "${needle}"`);
  }
  for (const needle of item.mustNot ?? []) {
    if (html.includes(needle)) errors.push(`unexpected "${needle}"`);
  }
  return { name: item.name, path: item.path, ok: errors.length === 0, errors };
}

const results = [];
for (const item of REQUIRED) {
  results.push(await check(item));
}

const failed = results.filter((r) => !r.ok);
console.log(JSON.stringify({ base: BASE, passed: results.length - failed.length, failed: failed.length, results }, null, 2));
process.exit(failed.length ? 1 : 0);
