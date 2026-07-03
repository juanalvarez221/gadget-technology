import { recentOrders } from "@/data/dashboardMock";
import { formatMoney } from "@/lib/formatMoney";

const statusColors: Record<string, string> = {
  pendiente: "text-gadget",
  confirmado: "text-electric",
  enviado: "text-cyan",
  entregado: "text-available",
};

export function RecentOrdersMock() {
  return (
    <div className="glass-card overflow-x-auto rounded-xl p-6">
      <h3 className="mb-4 font-semibold">Pedidos recientes</h3>
      <table className="w-full min-w-[500px] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-muted">
            <th className="pb-3 pr-4">ID</th>
            <th className="pb-3 pr-4">Cliente</th>
            <th className="pb-3 pr-4">Producto</th>
            <th className="pb-3 pr-4">Monto</th>
            <th className="pb-3 pr-4">Estado</th>
            <th className="pb-3">Fecha</th>
          </tr>
        </thead>
        <tbody>
          {recentOrders.map((o) => (
            <tr key={o.id} className="border-b border-border last:border-0">
              <td className="py-3 pr-4 font-mono text-xs">{o.id}</td>
              <td className="py-3 pr-4">{o.customer}</td>
              <td className="py-3 pr-4">{o.product}</td>
              <td className="py-3 pr-4">{formatMoney(o.amount)}</td>
              <td className={`py-3 pr-4 capitalize ${statusColors[o.status]}`}>{o.status}</td>
              <td className="py-3 text-muted">{o.date}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-xs text-muted">
        Vista simulada del módulo de pedidos. En la siguiente fase podrás confirmar, enviar y dar seguimiento desde aquí.
      </p>
    </div>
  );
}
