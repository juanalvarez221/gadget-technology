import { Skeleton } from "@/components/ui/skeleton";

export default function AccessLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando accesos">
      <Skeleton className="h-8 w-36" />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Skeleton className="h-80 rounded-[var(--ops-radius-md)]" />
        <div className="space-y-4">
          <Skeleton className="h-64 rounded-[var(--ops-radius-md)]" />
          <Skeleton className="h-40 rounded-[var(--ops-radius-md)]" />
        </div>
      </div>
    </div>
  );
}
