import { OpsEmpty, OpsPageHeader } from "@/components/dashboard/ops";
import { CouponsWorkspace } from "@/components/dashboard/CouponsWorkspace";
import { getActor, requirePermission } from "@/lib/auth/authorize.server";
import { can } from "@/lib/auth/permissions";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import { hasDatabaseEnv } from "@/lib/env.server";
import { parseCouponsFilter } from "@/lib/ops/couponsListState";
import { getCouponsHub } from "@/modules/commerce/CouponService.server";

export const metadata = {
  title: "Cupones | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DashboardCouponsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission("coupons:read", "/dashboard/coupons");
  const actor = await getActor();
  const canWrite = actor ? can(actor.roles, "coupons:write") : false;
  const params = await searchParams;
  const initialFilter = parseCouponsFilter(params);

  if (!hasDatabaseEnv()) {
    return (
      <div>
        <OpsPageHeader
          title="Cupones"
          description="Descuentos en productos y envío gratis."
        />
        <OpsEmpty
          variant="offline"
          title={NEEDS_DATABASE_COPY.title}
          description={NEEDS_DATABASE_COPY.description}
        />
      </div>
    );
  }

  const hub = await getCouponsHub();

  return (
    <CouponsWorkspace
      rows={hub.rows}
      canWrite={canWrite}
      totalDiscountCop={hub.totalDiscountCop}
      totalRedemptions={hub.totalRedemptions}
      freeShippingRedemptions={hub.freeShippingRedemptions}
      initialFilter={initialFilter}
    />
  );
}
