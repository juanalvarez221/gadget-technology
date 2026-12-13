import { ArrowLeft } from "lucide-react";
import { OpsActionButton, OpsEmpty, OpsPageHeader } from "@/components/dashboard/ops";
import { CouponDetailView } from "@/components/dashboard/CouponDetailView";
import { actorCan, requirePermission } from "@/lib/auth/authorize.server";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import { hasDatabaseEnv } from "@/lib/env.server";
import {
  getCouponByCode,
  listCouponRedemptions,
} from "@/modules/commerce/CouponService.server";

export const metadata = {
  title: "Cupón | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DashboardCouponDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const actor = await requirePermission("coupons:read", "/dashboard/coupons");
  const { code } = await params;
  const canWrite = actorCan(actor, "coupons:write");

  if (!hasDatabaseEnv()) {
    return (
      <div>
        <OpsPageHeader title="Cupón" />
        <OpsEmpty
          variant="offline"
          title={NEEDS_DATABASE_COPY.title}
          description={NEEDS_DATABASE_COPY.description}
        />
      </div>
    );
  }

  const coupon = await getCouponByCode(decodeURIComponent(code));
  if (!coupon) {
    return (
      <div>
        <OpsPageHeader title="Cupón" />
        <OpsEmpty
          title="No encontramos ese cupón"
          description="Puede estar mal el enlace o el código ya no existe."
          action={{ label: "Volver a cupones", href: "/dashboard/coupons" }}
        />
      </div>
    );
  }

  const redemptions = await listCouponRedemptions(coupon.id);

  return (
    <div>
      <OpsPageHeader
        title={coupon.name}
        description={coupon.code}
        actions={
          <OpsActionButton variant="ghost" href="/dashboard/coupons">
            <ArrowLeft className="size-3.5" aria-hidden />
            Cupones
          </OpsActionButton>
        }
      />
      <CouponDetailView
        coupon={coupon}
        redemptions={redemptions}
        canWrite={canWrite}
      />
    </div>
  );
}
