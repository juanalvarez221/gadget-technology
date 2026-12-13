import { AccessGrantForm } from "@/components/dashboard/AccessGrantForm";
import { AccessTable } from "@/components/dashboard/AccessTable";
import { OpsEmpty, OpsPageHeader, OpsPanel } from "@/components/dashboard/ops";
import { requirePermission } from "@/lib/auth/authorize.server";
import { can, APP_ROLES, ROLE_LABELS } from "@/lib/auth/permissions";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import { getAccessSnapshot } from "@/lib/dashboard/queries.server";

export const metadata = {
  title: "Accesos | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const ROLE_BLURBS: Record<(typeof APP_ROLES)[number], string> = {
  admin: "Todo el panel",
  catalog_manager: "Catálogo e inventario",
  support: "Pedidos y asesorías",
  viewer: "Solo lectura",
};

export default async function DashboardAccessPage() {
  const actor = await requirePermission("access:read", "/dashboard/access");
  const access = await getAccessSnapshot();
  const canWrite = can(actor.roles, "access:write");

  if (!access.available) {
    return (
      <div>
        <OpsPageHeader
          title="Accesos"
          description="Equipo con acceso al panel."
        />
        <OpsEmpty
          variant="offline"
          title={NEEDS_DATABASE_COPY.title}
          description={NEEDS_DATABASE_COPY.description}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <OpsPageHeader
        title="Accesos"
        description={
          canWrite
            ? "Concedé roles y revocá accesos. No podés quitarte admin a vos mismo."
            : "Solo lectura. Quién entra al panel y con qué alcance."
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <OpsPanel
          title="Equipo"
          description={`${access.rows.length} ${access.rows.length === 1 ? "cuenta" : "cuentas"}`}
        >
          <AccessTable
            rows={access.rows}
            currentUserId={actor.id}
            canWrite={canWrite}
          />
        </OpsPanel>

        <div className="space-y-4">
          {canWrite ? (
            <OpsPanel
              title="Conceder acceso"
              description="Crea o actualiza cuenta y suma un rol."
            >
              <AccessGrantForm />
            </OpsPanel>
          ) : null}

          <OpsPanel title="Roles" description="Alcance de cada perfil.">
            <ul className="divide-y divide-[var(--ops-border)]">
              {APP_ROLES.map((role) => (
                <li
                  key={role}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <span className="font-medium">{ROLE_LABELS[role]}</span>
                  <span className="text-sm text-[var(--ops-text-secondary)]">
                    {ROLE_BLURBS[role]}
                  </span>
                </li>
              ))}
            </ul>
          </OpsPanel>
        </div>
      </div>
    </div>
  );
}
