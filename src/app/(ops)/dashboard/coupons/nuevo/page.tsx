import { ArrowLeft } from "lucide-react";
import { OpsActionButton, OpsEmpty, OpsPageHeader } from "@/components/dashboard/ops";
import { CouponEditorForm } from "@/components/dashboard/CouponEditorForm";
import { actorCan, requirePermission } from "@/lib/auth/authorize.server";

export const metadata = {
  title: "Nuevo cupón | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DashboardCouponCreatePage() {
  const actor = await requirePermission("coupons:read", "/dashboard/coupons");
  const canWrite = actorCan(actor, "coupons:write");

  return (
    <div>
      <OpsPageHeader
        title="Nuevo cupón"
        description="Código, beneficio, vigencia y tope. El cliente lo escribe en el checkout."
        actions={
          <OpsActionButton variant="ghost" href="/dashboard/coupons">
            <ArrowLeft className="size-3.5" aria-hidden />
            Cupones
          </OpsActionButton>
        }
      />
      {canWrite ? (
        <CouponEditorForm />
      ) : (
        <OpsEmpty
          variant="denied"
          title="Sin permiso para crear"
          description="Hace falta rol de catálogo o administrador."
          action={{ label: "Volver a cupones", href: "/dashboard/coupons" }}
        />
      )}
    </div>
  );
}
