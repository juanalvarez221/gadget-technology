export default function InventoryProductLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Cargando ficha">
      <div className="h-8 w-64 animate-pulse rounded bg-[var(--ops-border)]" />
      <div className="grid gap-6 lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]">
        <div className="aspect-[4/3] animate-pulse rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[#1a1a1e]" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-10 animate-pulse rounded border border-[var(--ops-border)] bg-[var(--gt-bg)]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
