import { Skeleton } from "@/components/ui/skeleton";

export default function ResumenLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando resumen">
      <Skeleton className="h-8 w-36" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[5.5rem] rounded-[var(--ops-radius-md)]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-[var(--ops-radius-md)]" />
        <Skeleton className="h-64 rounded-[var(--ops-radius-md)]" />
      </div>
    </div>
  );
}
