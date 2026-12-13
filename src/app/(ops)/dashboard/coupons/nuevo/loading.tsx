import { Skeleton } from "@/components/ui/skeleton";

export default function CouponCreateLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando nuevo cupón">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 rounded-[var(--ops-radius-md)]" />
      <Skeleton className="h-64 rounded-[var(--ops-radius-md)]" />
    </div>
  );
}
