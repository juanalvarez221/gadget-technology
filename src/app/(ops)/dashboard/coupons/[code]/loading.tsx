import { Skeleton } from "@/components/ui/skeleton";

export default function CouponDetailLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando cupón">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-32 rounded-[var(--ops-radius-md)]" />
      <Skeleton className="h-64 rounded-[var(--ops-radius-md)]" />
    </div>
  );
}
