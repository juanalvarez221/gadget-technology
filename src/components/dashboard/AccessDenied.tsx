import { ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { LogoutButton } from "@/components/dashboard/LogoutButton";

interface AccessDeniedProps {
  email: string | null;
}

/**
 * Mostrado cuando la sesión es válida pero no tiene rol de panel.
 */
export function AccessDenied({ email }: AccessDeniedProps) {
  return (
    <EmptyState
      icon={<ShieldAlert className="h-8 w-8" />}
      title="Sin acceso"
      description={
        email
          ? "Esta cuenta no tiene permisos para esta superficie."
          : "No tenés permisos para esta superficie."
      }
      action={<LogoutButton />}
    />
  );
}
