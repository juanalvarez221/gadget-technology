"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { OpsActionButton } from "@/components/dashboard/ops";
import { APP_ROLES, ROLE_LABELS } from "@/lib/auth/permissions";
import {
  grantAccessAction,
} from "@/modules/admin/access/accessActions.server";
import {
  INITIAL_ACCESS_ACTION_STATE,
} from "@/modules/admin/access/accessActionState";

const fieldClass =
  "h-10 border-[var(--ops-border)] bg-[var(--ops-bg)] text-[var(--ops-text-primary)]";

export function AccessGrantForm() {
  const [state, action, pending] = useActionState(
    grantAccessAction,
    INITIAL_ACCESS_ACTION_STATE
  );
  const toasted = useRef<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "idle") return;
    const key = `${state.status}:${state.message ?? ""}`;
    if (toasted.current === key) return;
    toasted.current = key;
    if (state.status === "success") {
      toast.success(state.message ?? "Acceso concedido");
      formRef.current?.reset();
    } else if (state.status === "error" && state.message) {
      toast.error(state.message);
    }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-3">
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Email</span>
        <Input
          name="email"
          type="email"
          required
          autoComplete="off"
          disabled={pending}
          className={fieldClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Nombre</span>
        <Input
          name="displayName"
          maxLength={80}
          disabled={pending}
          className={fieldClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Contraseña (mín. 12)</span>
        <Input
          name="password"
          type="password"
          required
          minLength={12}
          maxLength={72}
          autoComplete="new-password"
          disabled={pending}
          className={fieldClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Rol</span>
        <select
          name="role"
          required
          disabled={pending}
          defaultValue="catalog_manager"
          className="flex h-10 w-full rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--ops-bg)] px-3 py-2 text-sm text-[var(--ops-text-primary)] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ops-accent-ring)] disabled:opacity-50"
        >
          {APP_ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
      </label>
      <OpsActionButton type="submit" variant="primary" disabled={pending}>
        {pending ? "Concediendo…" : "Conceder acceso"}
      </OpsActionButton>
      <p className="text-[11px] leading-relaxed text-[var(--ops-text-tertiary)]">
        Si la cuenta ya existe, se actualiza la contraseña y se suma el rol.
      </p>
    </form>
  );
}
