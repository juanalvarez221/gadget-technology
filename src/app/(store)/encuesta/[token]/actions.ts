"use server";

import { submitOrderFeedback } from "@/modules/mail/feedback.server";

export async function submitFeedbackAction(raw: unknown) {
  return submitOrderFeedback(raw);
}
