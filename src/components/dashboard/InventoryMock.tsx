import { inventoryAlerts, catalogAlerts } from "@/data/dashboardMock";

export function InventoryMock() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="glass-card rounded-xl p-6">
        <h3 className="mb-4 font-semibold">Productos con bajo stock</h3>
        <ul className="space-y-3">
          {inventoryAlerts.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm"
            >
              <span>{item.product}</span>
              <span className="text-destructive">{item.stock} uds.</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="glass-card rounded-xl p-6">
        <h3 className="mb-4 font-semibold">Alertas de catálogo</h3>
        <ul className="space-y-2 text-sm text-muted">
          {catalogAlerts.map((alert) => (
            <li key={alert} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gadget" />
              {alert}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
