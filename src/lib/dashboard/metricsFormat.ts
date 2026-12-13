/** Formatters for ops metrics. Safe for client and server. */

export function formatDwell(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0 s";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec} s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return rem === 0 ? `${min} min` : `${min} min ${rem} s`;
}

export function formatDeltaPct(delta: number | null | undefined): string | null {
  if (delta === null || delta === undefined) return null;
  const sign = delta > 0 ? "+" : "";
  return `${sign}${delta}%`;
}

export function humanizeSlug(slug: string): string {
  return slug.replace(/-/g, " ").trim();
}

export function labelForStorePath(path: string): string {
  const clean = (path.split("?")[0] || "/").replace(/\/+$/, "") || "/";
  if (clean === "/") return "Inicio";
  if (clean === "/catalog") return "Vitrina";
  if (clean.startsWith("/catalog/")) {
    const slug = clean.slice("/catalog/".length);
    return slug ? `Vitrina · ${slug}` : "Vitrina";
  }
  if (clean.startsWith("/product/")) return "Ficha de producto";
  if (clean === "/advisor" || clean.startsWith("/advisor/")) return "Inspector";
  if (clean === "/checkout" || clean.startsWith("/checkout/")) return "Checkout";
  if (clean === "/carrito" || clean === "/cart" || clean.startsWith("/cart")) {
    return "Carrito";
  }
  if (clean === "/contacto" || clean.startsWith("/contacto/")) return "Contacto";
  if (clean.startsWith("/legal") || clean === "/privacidad") return "Legal";
  return clean;
}

export function pctChange(current: number, prior: number): number | null {
  if (prior <= 0) return current > 0 ? 100 : null;
  return Math.round(((current - prior) / prior) * 100);
}
