"use client";

import { useActionState, useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import {
  OpsActionButton,
  OpsTanStackTable,
  type OpsTanStackColumnDef,
} from "@/components/dashboard/ops";
import { ROLE_LABELS, type AppRole } from "@/lib/auth/permissions";
import type { AccessRow } from "@/lib/dashboard/queries.server";
import { revokeAccessAction } from "@/modules/admin/access/accessActions.server";
import { INITIAL_ACCESS_ACTION_STATE } from "@/modules/admin/access/accessActionState";

interface AccessTableProps {
  rows: readonly AccessRow[];
  currentUserId: string;
  canWrite: boolean;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" }).format(
    new Date(value)
  );
}

function roleBadgeVariant(
  role: AppRole
): "default" | "secondary" | "success" | "warning" | "violet" {
  if (role === "admin") return "warning";
  if (role === "catalog_manager") return "default";
  if (role === "support") return "success";
  return "secondary";
}

function RevokeRoleButton({
  userId,
  role,
  disabled,
}: {
  userId: string;
  role: AppRole;
  disabled: boolean;
}) {
  const [state, action, pending] = useActionState(
    revokeAccessAction,
    INITIAL_ACCESS_ACTION_STATE
  );
  const toasted = useRef<string | null>(null);

  useEffect(() => {
    if (state.status === "idle") return;
    const key = `${state.status}:${state.message ?? ""}`;
    if (toasted.current === key) return;
    toasted.current = key;
    if (state.status === "success") {
      toast.success(state.message ?? "Rol quitado");
    } else if (state.status === "error" && state.message) {
      toast.error(state.message);
    }
  }, [state]);

  return (
    <form action={action} className="inline">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="role" value={role} />
      <OpsActionButton
        type="submit"
        variant="ghost"
        disabled={disabled || pending}
        className="h-6 px-1.5 text-[10px]"
      >
        {pending ? "…" : "Quitar"}
      </OpsActionButton>
    </form>
  );
}

export function AccessTable({
  rows,
  currentUserId,
  canWrite,
}: AccessTableProps) {
  const columns = useMemo<OpsTanStackColumnDef<AccessRow>[]>(
    () => [
      {
        id: "account",
        header: "Cuenta",
        cell: ({ row }) => (
          <div>
            <span className="font-medium">
              {row.original.displayName ??
                row.original.email ??
                row.original.userId.slice(0, 8)}
            </span>
            {row.original.userId === currentUserId ? (
              <Badge variant="warning" className="ml-2">
                vos
              </Badge>
            ) : null}
            {row.original.email && row.original.displayName ? (
              <p className="text-xs text-[var(--ops-text-tertiary)]">
                {row.original.email}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "roles",
        header: "Roles",
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1.5">
            {row.original.roles.map((role) => (
              <span key={role} className="inline-flex items-center gap-1">
                <Badge variant={roleBadgeVariant(role)}>
                  {ROLE_LABELS[role]}
                </Badge>
                {canWrite ? (
                  <RevokeRoleButton
                    userId={row.original.userId}
                    role={role}
                    disabled={
                      row.original.userId === currentUserId && role === "admin"
                    }
                  />
                ) : null}
              </span>
            ))}
          </div>
        ),
      },
      {
        id: "created",
        header: "Alta",
        cell: ({ row }) => (
          <span className="text-[var(--ops-text-secondary)]">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
    ],
    [canWrite, currentUserId]
  );

  return (
    <OpsTanStackTable
      columns={columns}
      data={[...rows]}
      getRowId={(row) => row.userId}
      searchable
      searchPlaceholder="Buscar por nombre o email…"
      emptyState={{
        title: "Sin roles asignados",
        description: "Todavía no hay cuentas en el equipo.",
      }}
    />
  );
}
