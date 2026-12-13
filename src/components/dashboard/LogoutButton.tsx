"use client";

import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/lib/auth/logoutAction.server";

/** Server form: logging out is a mutation, so it must not be a GET link. */
export function LogoutButton({ compact = false }: { compact?: boolean }) {
  return (
    <form action={logoutAction}>
      <Button
        type="submit"
        variant="ghost"
        size={compact ? "icon" : "sm"}
        aria-label="Salir"
      >
        <LogOut aria-hidden />
        {compact ? null : "Salir"}
      </Button>
    </form>
  );
}
