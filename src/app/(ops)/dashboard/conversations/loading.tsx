import { Skeleton } from "@/components/ui/skeleton";

export default function ConversationsLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando asesorías">
      <Skeleton className="h-8 w-40" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-[5.5rem] rounded-[var(--ops-radius-md)]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_240px]">
        <Skeleton className="h-80 rounded-[var(--ops-radius-md)]" />
        <Skeleton className="h-48 rounded-[var(--ops-radius-md)]" />
      </div>
    </div>
  );
}
