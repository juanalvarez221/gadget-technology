import { cookies } from "next/headers";
import { OpsShell } from "@/components/dashboard/ops/OpsShell";
import { AccessDenied } from "@/components/dashboard/AccessDenied";
import { requireActor } from "@/lib/auth/authorize.server";
import {
  can,
  highestRole,
  visibleNavFor,
} from "@/lib/auth/permissions";
import {
  OPS_SIDEBAR_COOKIE,
  parseSidebarCollapsed,
} from "@/lib/ops/sidebarCookie";

export const metadata = {
  title: "Panel",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      noarchive: true,
      nosnippet: true,
    },
  },
  referrer: "no-referrer" as const,
};

export const dynamic = "force-dynamic";

/**
 * Authorization gate for `/dashboard/**`.
 * Every page also runs its own `requirePermission`.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await requireActor("/dashboard");
  const authorized = can(actor.roles, "dashboard:view");
  const cookieStore = await cookies();
  const sidebarCollapsed = parseSidebarCollapsed(
    cookieStore.get(OPS_SIDEBAR_COOKIE)?.value
  );
  const role = highestRole(actor.roles) ?? "viewer";

  if (!authorized) {
    return (
      <div className="ops min-h-dvh px-4 py-10">
        <AccessDenied email={actor.email} />
      </div>
    );
  }

  return (
    <OpsShell
      role={role}
      roleLabel={actor.roleLabel}
      userName={actor.displayName ?? actor.email ?? "Cuenta"}
      navItems={visibleNavFor(actor.roles)}
      sidebarCollapsedInitial={sidebarCollapsed}
      canCreateProduct={can(actor.roles, "catalog:write")}
      canCreateCoupon={can(actor.roles, "coupons:write")}
      canSearchOrders={can(actor.roles, "orders:read")}
    >
      {children}
    </OpsShell>
  );
}
