import "server-only";

import type { Product } from "@/data/products";
import { parseBraveWebHits, type BraveWebHit } from "@/lib/search/braveWebHits";
import { fetchBraveWebSearch } from "@/lib/search/braveWebSearch.server";
import {
  buildModelWebQuery,
  composeWebGroundedReply,
  formatWebLookupForPrompt,
} from "@/modules/inspector/webModelLookup";

const CACHE_TTL_MS = 30 * 60 * 1000;
const cache = new Map<string, { at: number; hits: BraveWebHit[] }>();

function cacheKey(productSlug: string, query: string): string {
  return `${productSlug}::${query.toLowerCase()}`;
}

export async function searchBraveWeb(query: string): Promise<BraveWebHit[]> {
  const data = await fetchBraveWebSearch(query, { count: 5, timeoutMs: 6_500 });
  if (!data) return [];
  return parseBraveWebHits(data);
}

export async function lookupModelOnWeb(input: {
  product: Product;
  question: string;
}): Promise<BraveWebHit[]> {
  const query = buildModelWebQuery(input.product, input.question);
  const key = cacheKey(input.product.slug, query);
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.hits;
  }

  const hits = await searchBraveWeb(query);
  cache.set(key, { at: Date.now(), hits });
  return hits;
}

export async function webGroundedProductQa(input: {
  product: Product;
  question: string;
  waUrl: string;
}): Promise<{
  hits: BraveWebHit[];
  content: string;
  promptNotes: string[];
}> {
  const hits = await lookupModelOnWeb({
    product: input.product,
    question: input.question,
  });
  return {
    hits,
    content: composeWebGroundedReply({
      product: input.product,
      question: input.question,
      hits,
      waUrl: input.waUrl,
    }),
    promptNotes: formatWebLookupForPrompt(input.product, input.question, hits),
  };
}
