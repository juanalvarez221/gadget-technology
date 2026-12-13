/** Client-only helpers: remember where the shopper was before opening a policy. */

export const LEGAL_RETURN_KEY = "gt-legal-return";
export const LEGAL_SCROLL_RESTORE_KEY = "gt-legal-scroll-restore";

export type LegalReturnState = {
  path: string;
  scrollY: number;
  savedAt: number;
};

const MAX_AGE_MS = 1000 * 60 * 60; // 1h

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function isLegalPath(path: string): boolean {
  return path === "/legal" || path.startsWith("/legal/");
}

export function clearLegalReturn(): void {
  if (!isBrowser()) return;
  try {
    sessionStorage.removeItem(LEGAL_RETURN_KEY);
  } catch {
    // ignore
  }
}

export function readLegalReturn(): LegalReturnState | null {
  if (!isBrowser()) return null;
  try {
    const raw = sessionStorage.getItem(LEGAL_RETURN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LegalReturnState>;
    if (
      typeof parsed.path !== "string" ||
      !parsed.path.startsWith("/") ||
      isLegalPath(parsed.path) ||
      typeof parsed.scrollY !== "number" ||
      typeof parsed.savedAt !== "number"
    ) {
      return null;
    }
    if (Date.now() - parsed.savedAt > MAX_AGE_MS) {
      sessionStorage.removeItem(LEGAL_RETURN_KEY);
      return null;
    }
    return {
      path: parsed.path,
      scrollY: Math.max(0, parsed.scrollY),
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

export function captureLegalReturn(pathname: string, search = ""): void {
  if (!isBrowser()) return;
  const path = `${pathname}${search}`;
  if (isLegalPath(path)) return;
  try {
    const state: LegalReturnState = {
      path,
      scrollY: Math.round(window.scrollY),
      savedAt: Date.now(),
    };
    sessionStorage.setItem(LEGAL_RETURN_KEY, JSON.stringify(state));
  } catch {
    // private mode / quota
  }
}

export function queueLegalScrollRestore(path: string, scrollY: number): void {
  if (!isBrowser()) return;
  try {
    sessionStorage.setItem(
      LEGAL_SCROLL_RESTORE_KEY,
      JSON.stringify({ path, scrollY, savedAt: Date.now() })
    );
  } catch {
    // ignore
  }
}

export function consumeLegalScrollRestore(
  currentPath: string
): number | null {
  if (!isBrowser()) return null;
  try {
    const raw = sessionStorage.getItem(LEGAL_SCROLL_RESTORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      path?: string;
      scrollY?: number;
      savedAt?: number;
    };
    sessionStorage.removeItem(LEGAL_SCROLL_RESTORE_KEY);
    if (
      parsed.path !== currentPath ||
      typeof parsed.scrollY !== "number" ||
      typeof parsed.savedAt !== "number" ||
      Date.now() - parsed.savedAt > 30_000
    ) {
      return null;
    }
    return Math.max(0, parsed.scrollY);
  } catch {
    return null;
  }
}

/** Human label for the return CTA. */
export function labelForLegalReturn(path: string): string {
  const bare = path.split("?")[0]?.split("#")[0] ?? "/";
  if (bare === "/") return "Volver al inicio";
  if (bare === "/catalog" || bare.startsWith("/catalog/")) {
    return "Volver al catálogo";
  }
  if (bare.startsWith("/product/")) return "Volver al producto";
  if (bare === "/checkout" || bare.startsWith("/checkout/")) {
    return "Volver al checkout";
  }
  if (bare === "/advisor" || bare.startsWith("/advisor")) {
    return "Volver a la asesoría";
  }
  if (bare === "/contacto") return "Volver a contacto";
  if (bare.startsWith("/encuesta/")) return "Volver a la encuesta";
  return "Volver a donde estabas";
}
