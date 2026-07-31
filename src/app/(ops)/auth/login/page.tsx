import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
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
      <h1 className="sr-only">Acceso</h1>
      <div className="w-full max-w-sm">
        <LoginForm next={safeNext(next)} disabled={disabled} />
      </div>
    </div>
  );
}
