import { redirect } from "next/navigation";
import { LEGAL_ROUTES } from "@/lib/legalRoutes";

export default function EnviosPolicyRedirect() {
  redirect(LEGAL_ROUTES.pedidos);
}
