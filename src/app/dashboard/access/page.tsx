import { SectionHeader } from "@/components/shared/SectionHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { AccessTable } from "@/components/dashboard/AccessTable";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { requirePermission } from "@/lib/auth/authorize.server";
import { NEEDS_SUPABASE_COPY } from "@/lib/dashboard/copy";
import { getAccessSnapshot } from "@/lib/dashboard/queries.server";
import { APP_ROLES, ROLE_LABELS, ROLE_PERMISSIONS } from "@/lib/auth/permissions";

export const metadata = {
  title: "Accesos | Centro de control",
  robots: { index: false, follow: false },
};

export default async function DashboardAccessPage() {
  const actor = await requirePermission("access:read", "/dashboard/access");
  const access = await getAccessSnapshot();

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Accesos"
        title="Quién puede entrar y hasta dónde."
        description="Los roles se otorgan y revocan con los scripts de operación (bootstrap-admin y revoke-access). No se pueden auto-asignar desde la interfaz."
      />

      <DashboardPanel
        title="Cuentas con rol asignado"
        description="Se listan únicamente cuentas internas presentes en user_roles."
      >
        {access.available ? (
          <AccessTable rows={access.rows} currentUserId={actor.id} />
        ) : (
          <EmptyState {...NEEDS_SUPABASE_COPY} />
        )}
      </DashboardPanel>

      <DashboardPanel
        title="Matriz de permisos"
        description="Misma matriz que aplica el servidor en cada página y acción."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th className="pb-3 pr-4 font-medium">Rol</th>
                <th className="pb-3 font-medium">Permisos</th>
              </tr>
            </thead>
            <tbody>
              {APP_ROLES.map((role) => (
                <tr key={role} className="border-b border-border last:border-0">
                  <td className="py-3 pr-4 align-top font-medium">
                    {ROLE_LABELS[role]}
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {ROLE_PERMISSIONS[role].map((permission) => (
                        <code
                          key={permission}
                          className="rounded-md border border-border bg-surface/60 px-1.5 py-0.5 text-xs text-muted"
                        >
                          {permission}
                        </code>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DashboardPanel>
    </div>
  );
}
