/**
 * Recolorea el ciclorama de las portadas *-yellow.png
 * al naranja de marca #FF7800, conservando sombras y luces.
 *
 * Uso: node scripts/recolor-category-covers.mjs
 *      node scripts/recolor-category-covers.mjs tablets-yellow.png
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.join(import.meta.dirname, "..");
const DIR = path.join(ROOT, "public", "categories");

/** Naranja de marca (--gt-cover-yellow / logo) */
const BRAND_HUE = 28.235; // #FF7800

function rgbToHsv(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const v = max;
  const d = max - min;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return [h, s, v];
}

function hsvToRgb(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (h < 60) [rp, gp, bp] = [c, x, 0];
  else if (h < 120) [rp, gp, bp] = [x, c, 0];
  else if (h < 180) [rp, gp, bp] = [0, c, x];
  else if (h < 240) [rp, gp, bp] = [0, x, c];
  else if (h < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return [clamp8((rp + m) * 255), clamp8((gp + m) * 255), clamp8((bp + m) * 255)];
}

function clamp8(n) {
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Máscara del estudio cálido (pared, piso, aros LED, bounce).
 * Protege piel, gris del gabán, metal y negros.
 */
function studioWarmMask(r, g, b) {
  const [h, s, v] = rgbToHsv(r, g, b);
  if (v < 0.045) return 0;

  const hueDist = Math.min(Math.abs(h - 32), 360 - Math.abs(h - 32));
  const hueW = 1 - smoothstep(22, 36, hueDist);
  const satW = smoothstep(0.42, 0.72, s);
  const br = r > 10 ? b / r : 1;
  const blueW = 1 - smoothstep(0.1, 0.3, br);
  const gr = r > 10 ? g / r : 0;
  const greenW = smoothstep(0.16, 0.3, gr) * (1 - smoothstep(0.92, 1.05, gr));

  return Math.min(1, hueW * satW * blueW * greenW);
}

function mapToStudioOrange(r, g, b, valueScale = 1) {
  const [, , v] = rgbToHsv(r, g, b);
  const [nr, ng, nb] = hsvToRgb(BRAND_HUE, 1, Math.min(1, v * valueScale));
  return { r: nr, g: ng, b: nb };
}

async function recolorFile(file) {
  const src = path.join(DIR, file);
  const img = sharp(src);
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const out = Buffer.from(data);

  const studioValues = [];
  for (let i = 0; i < width * height; i++) {
    const o = i * channels;
    const a = studioWarmMask(data[o], data[o + 1], data[o + 2]);
    if (a < 0.85) continue;
    studioValues.push(rgbToHsv(data[o], data[o + 1], data[o + 2])[2]);
  }
  studioValues.sort((x, y) => x - y);
  const p90 = studioValues.length
    ? studioValues[Math.min(studioValues.length - 1, Math.floor(studioValues.length * 0.9))]
    : 1;
  const valueScale = p90 > 0.15 ? 1 / p90 : 1;

  let warmed = 0;
  for (let i = 0; i < width * height; i++) {
    const o = i * channels;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const a = studioWarmMask(r, g, b);
    if (a < 0.004) continue;
    const mapped = mapToStudioOrange(r, g, b, valueScale);
    out[o] = clamp8(r + (mapped.r - r) * a);
    out[o + 1] = clamp8(g + (mapped.g - g) * a);
    out[o + 2] = clamp8(b + (mapped.b - b) * a);
    warmed++;
  }

  const tmp = src.replace(/\.png$/i, ".recolor-tmp.png");
  await sharp(out, { raw: { width, height, channels } })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(tmp);
  fs.renameSync(tmp, src);
  return { file, width, height, warmed, total: width * height, valueScale };
}

const files = fs
  .readdirSync(DIR)
  .filter((f) => f.endsWith("-yellow.png"))
  .sort();

const named = new Set(process.argv.filter((a) => a.endsWith(".png")).map((a) => path.basename(a)));
const selected = named.size ? files.filter((f) => named.has(f)) : files;

for (const file of selected) {
  const result = await recolorFile(file);
  const pct = ((result.warmed / result.total) * 100).toFixed(1);
  console.log(
    `[recolor] ${file}  ${result.width}x${result.height}  studio ${pct}%  lift ${result.valueScale.toFixed(2)}`
  );
}
