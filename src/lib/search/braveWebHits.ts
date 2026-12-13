export interface BraveWebHit {
  title: string;
  snippet: string;
  url: string;
  host: string;
}

export function hostFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function parseBraveWebHits(data: unknown): BraveWebHit[] {
  if (!data || typeof data !== "object") return [];
  const web = (data as { web?: { results?: unknown } }).web;
  if (!web || !Array.isArray(web.results)) return [];
  const hits: BraveWebHit[] = [];
  for (const raw of web.results) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as { title?: unknown; description?: unknown; url?: unknown };
    const title = typeof row.title === "string" ? row.title.trim() : "";
    const snippet = typeof row.description === "string" ? row.description.trim() : "";
    const url = typeof row.url === "string" ? row.url.trim() : "";
    if (!snippet || !url.startsWith("https://")) continue;
    hits.push({
      title: title.slice(0, 160),
      snippet: snippet.slice(0, 320),
      url: url.slice(0, 300),
      host: hostFromUrl(url),
    });
    if (hits.length >= 5) break;
  }
  return hits;
}
