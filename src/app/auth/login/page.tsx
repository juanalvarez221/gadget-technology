import { redirect } from "next/navigation";
import { PageShell } from "@/components/shared/PageShell";
import { GadgetLogo } from "@/components/shared/GadgetLogo";
import { LoginForm } from "@/components/auth/LoginForm";
import { getActor } from "@/lib/auth/authorize.server";
import { hasSupabaseAuthEnv } from "@/lib/env.server";

export const metadata = {
  title: "Acceso administrativo",
  description: "Ingreso al centro de control de Gadget Technology.",
  robots: { index: false, follow: false },
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; signedOut?: string }>;
}

function safeNext(value: string | undefined): string {
  if (!value || !value.startsWith("/dashboard") || value.startsWith("//")) {
    return "/dashboard";
  }
  return value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next, signedOut } = await searchParams;

  // Verified session check — a stale cookie cannot bounce anyone into the panel.
  const actor = await getActor();
  if (actor) redirect(safeNext(next));

  const notice = signedOut
    ? "Cerraste la sesión. Volvé a ingresar para seguir administrando."
    : !hasSupabaseAuthEnv()
      ? "Este entorno todavía no tiene Supabase Auth configurado, por lo que el ingreso está deshabilitado."
      : undefined;

  return (
    <PageShell>
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-16">
        <div className="lab-card-glow rounded-2xl p-8">
          <div className="mb-8 flex flex-col items-center text-center">
            <GadgetLogo size="md" priority />
            <span className="type-kicker mt-4 rounded-md border border-gadget/25 bg-gadget/8 px-2.5 py-1 text-gadget">
              Panel interno
            </span>
            <h1 className="mt-4 text-2xl font-bold">Centro de control</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Acceso restringido al equipo de Gadget Technology. Cada rol ve solo
              los módulos que le corresponden.
            </p>
          </div>

          <LoginForm next={safeNext(next)} notice={notice} />
        </div>
      </div>
    </PageShell>
  );
}
