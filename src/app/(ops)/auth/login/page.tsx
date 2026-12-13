import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { GadgetLogo } from "@/components/shared/GadgetLogo";
import { getActor } from "@/lib/auth/authorize.server";
import { hasDatabaseEnv } from "@/lib/env.server";

export const metadata = {
  title: "Acceso",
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

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

function safeNext(value: string | undefined): string {
  if (!value || !value.startsWith("/dashboard") || value.startsWith("//")) {
    return "/dashboard";
  }
  return value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next } = await searchParams;

  const actor = await getActor();
  if (actor) redirect(safeNext(next));

  const disabled = !hasDatabaseEnv();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-16">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <GadgetLogo size="md" className="h-11" priority />
          <h1 className="ops-display mt-6 text-2xl font-bold tracking-tight">
            Panel operativo
          </h1>
          <p className="mt-1.5 text-sm text-[var(--ops-text-secondary)]">
            Acceso del equipo. No es la tienda.
          </p>
        </div>
        <div className="rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--ops-surface)] p-6">
          <LoginForm next={safeNext(next)} disabled={disabled} />
        </div>
      </div>
    </div>
  );
}
