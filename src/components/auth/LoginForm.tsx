"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Input } from "@/components/ui/input";
import { OpsActionButton } from "@/components/dashboard/ops/OpsActionButton";
import { loginAction } from "@/lib/auth/loginAction.server";
import {
  INITIAL_LOGIN_STATE,
  type LoginFormState,
} from "@/lib/auth/loginFormState";

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <OpsActionButton
      type="submit"
      variant="primary"
      size="md"
      className="h-11 w-full"
      disabled={disabled || pending}
      aria-busy={pending}
    >
      {pending ? "Entrando…" : "Entrar al panel"}
    </OpsActionButton>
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
      className="relative space-y-5"
      noValidate
      autoComplete="on"
    >
      <input type="hidden" name="next" value={next} />

      {/* Honeypot. hidden from users, visible to naive bots */}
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

      <div className="space-y-1.5">
        <label
          htmlFor="email"
          className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ops-text-tertiary)]"
        >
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
          className="h-11 rounded-[var(--ops-radius-sm)] border-[var(--ops-border)] bg-[var(--ops-bg)] text-[var(--ops-text-primary)] placeholder:text-[var(--ops-text-tertiary)] focus-visible:ring-[var(--ops-accent-ring)]"
          aria-invalid={state.status === "error" || undefined}
          aria-describedby={state.status === "error" ? "login-error" : undefined}
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ops-text-tertiary)]"
        >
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
          className="h-11 rounded-[var(--ops-radius-sm)] border-[var(--ops-border)] bg-[var(--ops-bg)] text-[var(--ops-text-primary)] placeholder:text-[var(--ops-text-tertiary)] focus-visible:ring-[var(--ops-accent-ring)]"
          aria-invalid={state.status === "error" || undefined}
          aria-describedby={state.status === "error" ? "login-error" : undefined}
        />
      </div>

      {disabled ? (
        <p className="text-sm text-[var(--ops-warning)]">
          El panel no tiene base de datos configurada.
        </p>
      ) : null}

      {state.status === "error" && state.message ? (
        <p
          id="login-error"
          role="alert"
          className="text-sm text-[var(--ops-danger)]"
        >
          {state.message}
        </p>
      ) : null}

      <SubmitButton disabled={disabled} />
    </form>
  );
}
