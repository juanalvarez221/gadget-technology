"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  INITIAL_LOGIN_STATE,
  loginAction,
  type LoginFormState,
} from "@/app/auth/login/actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "Verificando…" : "Entrar al panel"}
    </Button>
  );
}

interface LoginFormProps {
  next: string;
  notice?: string;
}

export function LoginForm({ next, notice }: LoginFormProps) {
  const [state, action] = useActionState<LoginFormState, FormData>(
    loginAction,
    INITIAL_LOGIN_STATE
  );

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />

      {notice && (
        <p className="rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-sm text-muted">
          {notice}
        </p>
      )}

      <div className="space-y-2">
        <label htmlFor="email" className="type-kicker text-muted">
          Correo corporativo
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          placeholder="nombre@gadgettechnology.co"
          aria-describedby={state.status === "error" ? "login-error" : undefined}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="type-kicker text-muted">
          Contraseña
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          minLength={8}
          required
          placeholder="••••••••"
          aria-describedby={state.status === "error" ? "login-error" : undefined}
        />
      </div>

      {state.status === "error" && state.message && (
        <p
          id="login-error"
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {state.message}
        </p>
      )}

      <SubmitButton />

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
        <Lock className="h-3 w-3" />
        Sesión con cookies HttpOnly. No se guardan tokens en el navegador.
      </p>
    </form>
  );
}
