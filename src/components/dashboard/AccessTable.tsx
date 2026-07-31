import { ROLE_LABELS } from "@/lib/auth/permissions";
import type { AccessRow } from "@/lib/dashboard/queries.server";

interface AccessTableProps {
  rows: readonly AccessRow[];
  currentUserId: string;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" }).format(
    new Date(value)
  );
}

export function AccessTable({ rows, currentUserId }: AccessTableProps) {
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
        No hay roles asignados todavía.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-muted">
            <th className="pb-3 pr-4 font-medium">Cuenta</th>
            <th className="pb-3 pr-4 font-medium">Roles</th>
            <th className="pb-3 font-medium">Alta</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.userId} className="border-b border-border last:border-0">
              <td className="py-3 pr-4">
                <span className="font-medium">
                  {row.displayName ?? row.email ?? row.userId.slice(0, 8)}
                </span>
                {row.email && row.displayName && (
                  <span className="ml-2 text-xs text-muted">{row.email}</span>
                )}
                {row.userId === currentUserId && (
                  <span className="ml-2 rounded-md bg-gadget/10 px-1.5 py-0.5 text-xs text-gadget">
                    vos
                  </span>
                )}
              </td>
              <td className="py-3 pr-4">
                <div className="flex flex-wrap gap-1.5">
                  {row.roles.map((role) => (
                    <span
                      key={role}
                      className="rounded-md border border-border bg-surface/60 px-2 py-0.5 text-xs"
                    >
                      {ROLE_LABELS[role]}
                    </span>
                  ))}
                </div>
              </td>
              <td className="py-3 text-muted">{formatDate(row.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
