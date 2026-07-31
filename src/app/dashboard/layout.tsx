import Link from "next/link";
import { PageShell } from "@/components/shared/PageShell";
import { GadgetLogo } from "@/components/shared/GadgetLogo";
import { DashboardNav } from "@/components/dashboard/DashboardNav";
import { LogoutButton } from "@/components/dashboard/LogoutButton";
import { AccessDenied } from "@/components/dashboard/AccessDenied";
import { requireActor } from "@/lib/auth/authorize.server";
import { can, visibleNavFor } from "@/lib/auth/permissions";

export const metadata = {
  title: "Centro de control comercial",
  description: "Panel administrativo de Gadget Technology.",
  robots: { index: false, follow: false },
};

/**
 * Never prerender the admin surface. Without this, a build where Supabase Auth
 * is unset resolves the session without touching `cookies()` and Next would
 * happily emit these routes as static HTML.
 */
export const dynamic = "force-dynamic";

/**
 * First real authorization gate for `/dashboard/**`.
 *
 * Because layouts do not re-render on client-side navigation, every page below
 * repeats its own `requirePermission` check — this gate handles session validity
 * and the coarse "can this account see the panel at all" question.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await requireActor("/dashboard");
  const authorized = can(actor.roles, "dashboard:view");

  return (
    <PageShell>
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2" aria-label="Ir a la tienda">
            <GadgetLogo className="h-8" />
          </Link>

          {authorized && <DashboardNav items={visibleNavFor(actor.roles)} />}

          <div className="ml-auto flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium leading-tight">
                {actor.displayName ?? actor.email ?? "Cuenta interna"}
              </p>
              <p className="type-kicker text-muted">{actor.roleLabel}</p>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {authorized ? children : <AccessDenied email={actor.email} />}
      </div>
    </PageShell>
  );
}
