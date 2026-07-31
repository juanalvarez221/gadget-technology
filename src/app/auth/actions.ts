"use server";

import { redirect } from "next/navigation";
import { signOutCurrentSession } from "@/lib/auth/session.server";

/**
 * Ends the admin session: revokes the refresh token when possible and always
 * removes the HttpOnly cookies before sending the user back to the login page.
 */
export async function logoutAction(): Promise<void> {
  await signOutCurrentSession();
  redirect("/auth/login?signedOut=1");
}
