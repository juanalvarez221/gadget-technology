"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  INITIAL_LOGIN_STATE,
  loginAction,
  type LoginFormState,
} from "@/lib/auth/loginAction.server";

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      size="lg"
      className="w-full"
      disabled={disabled || pending}
      aria-busy={pending}
    >
      {pending ? "…" : "Continuar"}
    </Button>
  );
}

interface LoginFormProps {
  next: string;
  disabled?: boolean;
}

export function LoginForm({ next, disabled = false }: LoginFormProps) {
  const [state, action] = useActionState<LoginFormState, FormData>(
    loginAction,
    INITIAL_LOGIN_STATE
  );

  return (
    <form
      action={action}
      className="relative space-y-6"
      noValidate
      autoComplete="on"
    >
      <input type="hidden" name="next" value={next} />

      {/* Honeypot — hidden from users, visible to naive bots */}
      <div
        aria-hidden="true"
        className="absolute -left-[10000px] h-0 w-0 overflow-hidden opacity-0"
      >
        <label htmlFor="company">Company</label>
        <input
          id="company"
          name="company"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="email" className="block text-xs font-medium uppercase tracking-wide text-muted">
          Correo
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          disabled={disabled}
          maxLength={254}
          aria-invalid={state.status === "error" || undefined}
          aria-describedby={state.status === "error" ? "login-error" : undefined}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="block text-xs font-medium uppercase tracking-wide text-muted">
          Contraseña
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={disabled}
          minLength={12}
          maxLength={72}
          aria-invalid={state.status === "error" || undefined}
          aria-describedby={state.status === "error" ? "login-error" : undefined}
        />
      </div>

      {state.status === "error" && state.message ? (
        <p
          id="login-error"
          role="alert"
          className="text-sm text-destructive"
        >
          {state.message}
        </p>
      ) : null}

      <SubmitButton disabled={disabled} />
    </form>
  );
}
