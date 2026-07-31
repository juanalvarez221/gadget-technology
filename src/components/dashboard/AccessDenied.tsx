import { ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { LogoutButton } from "@/components/dashboard/LogoutButton";

interface AccessDeniedProps {
  email: string | null;
}

/**
 * Mostrado cuando la sesión es válida pero no tiene rol de panel.
 * Los roles se otorgan con `scripts/admin/bootstrap-admin.mjs`;
 * nadie puede autoasignárselos desde la UI.
 */
export function AccessDenied({ email }: AccessDeniedProps) {
  return (
    <EmptyState
      icon={<ShieldAlert className="h-8 w-8" />}
      title="Tu cuenta no tiene acceso al panel"
      description={`${
        email ? `Ingresaste como ${email}. ` : ""
      }Un administrador debe asignarte un rol antes de que puedas ver los módulos internos.`}
      action={<LogoutButton />}
    />
  );
}
