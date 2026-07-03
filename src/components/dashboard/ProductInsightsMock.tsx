import { topConsultedProducts, categoryViews } from "@/data/dashboardMock";

export function ProductInsightsMock() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="glass-card rounded-xl p-6">
        <h3 className="mb-4 font-semibold">Productos más consultados</h3>
        <ul className="space-y-3">
          {topConsultedProducts.map((p, i) => (
            <li key={p.name} className="flex items-center justify-between text-sm">
              <span>
                <span className="mr-2 text-muted">{i + 1}.</span>
                {p.name}
              </span>
              <span className="text-cyan">{p.views} vistas</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="glass-card rounded-xl p-6">
        <h3 className="mb-4 font-semibold">Categorías más vistas</h3>
        <ul className="space-y-3">
          {categoryViews.map((c) => (
            <li key={c.category}>
              <div className="mb-1 flex justify-between text-sm">
                <span>{c.category}</span>
                <span className="text-muted">{c.percentage}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-electric"
                  style={{ width: `${c.percentage}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
