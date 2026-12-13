import { Skeleton } from "@/components/ui/skeleton";

export default function CustomersLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando clientes">
      <Skeleton className="h-8 w-40" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[5.5rem] rounded-[var(--ops-radius-md)]" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-[var(--ops-radius-md)]" />
    </div>
  );
}
