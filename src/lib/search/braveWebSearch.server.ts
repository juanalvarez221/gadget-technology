import "server-only";

/**
 * Búsqueda web Brave Search (la misma clave que usa el enrich de fichas).
 * Sin clave o si falla, devolvemos null y el caller sigue sin inventar.
 */
export async function fetchBraveWebSearch(
  query: string,
  options: { count?: number; timeoutMs?: number } = {}
): Promise<unknown | null> {
  const key = process.env.BRAVE_SEARCH_API_KEY?.trim();
  const q = query.trim();
  if (!key || !q) return null;

  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.searchParams.set("q", q.slice(0, 180));
  url.searchParams.set("count", String(options.count ?? 5));

  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "X-Subscription-Token": key,
      },
      signal: AbortSignal.timeout(options.timeoutMs ?? 6_500),
    });
    if (!res.ok) return null;
    return (await res.json()) as unknown;
  } catch {
    return null;
  }
}
