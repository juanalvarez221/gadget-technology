/**
 * Enrich form state for useActionState. Kept outside `"use server"` modules
 * because those may only export async functions.
 */

export type EnrichActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  draft?: {
    brand?: string;
    usageProfile: string;
    certainty: string;
    certaintyProfile: string;
    verdict: string;
    specsHighlight: string;
    forWho: string;
    notForWho: string;
    imageUrl?: string;
    enrichmentConfidence: string;
    notesForAdmin?: string;
  };
};

export const INITIAL_ENRICH_ACTION_STATE: EnrichActionState = {
  status: "idle",
};
