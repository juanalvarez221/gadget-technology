import { SectionHeader } from "@/components/shared/SectionHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { AccessTable } from "@/components/dashboard/AccessTable";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { requirePermission } from "@/lib/auth/authorize.server";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import { getAccessSnapshot } from "@/lib/dashboard/queries.server";
import { APP_ROLES, ROLE_LABELS } from "@/lib/auth/permissions";

export const metadata = {
  title: "Accesos | Operaciones",
  robots: { index: false, follow: false },
};

const ROLE_BLURBS: Record<(typeof APP_ROLES)[number], string> = {
  admin: "Todo el panel",
  catalog_manager: "Catálogo e inventario",
  support: "Pedidos y asesorías",
  viewer: "Solo lectura",
};

export default async function DashboardAccessPage() {
  const actor = await requirePermission("access:read", "/dashboard/access");
  const access = await getAccessSnapshot();

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Accesos"
        description="Quién entra al panel y con qué alcance."
      />

      <DashboardPanel title="Equipo">
        {access.available ? (
          <AccessTable rows={access.rows} currentUserId={actor.id} />
        ) : (
          <EmptyState {...NEEDS_DATABASE_COPY} />
        )}
      </DashboardPanel>

      <DashboardPanel title="Roles">
        <ul className="divide-y divide-border">
          {APP_ROLES.map((role) => (
            <li
              key={role}
              className="flex flex-wrap items-baseline justify-between gap-2 py-3 first:pt-0 last:pb-0"
            >
              <span className="font-medium">{ROLE_LABELS[role]}</span>
              <span className="text-sm text-muted">{ROLE_BLURBS[role]}</span>
            </li>
          ))}
        </ul>
      </DashboardPanel>
    </div>
  );
}
