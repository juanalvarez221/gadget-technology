import { Skeleton } from "@/components/ui/skeleton";

export default function MetricsLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando métricas">
      <Skeleton className="h-8 w-36" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[5.5rem] rounded-[var(--ops-radius-md)]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-48 rounded-[var(--ops-radius-md)]" />
        <Skeleton className="h-48 rounded-[var(--ops-radius-md)]" />
      </div>
      <Skeleton className="h-72 rounded-[var(--ops-radius-md)]" />
    </div>
  );
}
