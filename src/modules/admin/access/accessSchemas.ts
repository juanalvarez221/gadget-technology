import { z } from "zod";
import { APP_ROLES } from "@/lib/auth/permissions";
import { loginEmailSchema, loginPasswordSchema } from "@/lib/auth/loginCredentials";

export const grantAccessSchema = z.object({
  email: loginEmailSchema,
  password: loginPasswordSchema,
  displayName: z.string().trim().max(80, "Máximo 80 caracteres."),
  role: z.enum(APP_ROLES),
});

export const revokeAccessSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(APP_ROLES),
});

export type GrantAccessInput = z.infer<typeof grantAccessSchema>;
export type RevokeAccessInput = z.infer<typeof revokeAccessSchema>;
