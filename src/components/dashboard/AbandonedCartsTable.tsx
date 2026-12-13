import { formatMoney } from "@/lib/formatMoney";
import type { AbandonedCartSummary } from "@/modules/commerce/CartSnapshot.server";

function stepLabel(step: string | null): string {
  switch (step) {
    case "contact":
      return "Contacto";
    case "delivery":
      return "Entrega";
    case "payment":
      return "Pago";
    case "cart":
      return "Carrito";
    default:
      return "—";
  }
}

function whenLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleString("es-CO", {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

/** Digits-only E.164-ish for wa.me (Colombia default if 10 digits local). */
function phoneToWa(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return null;
  if (digits.length === 10 && digits.startsWith("3")) return `57${digits}`;
  return digits;
}

function recoveryMessage(cart: AbandonedCartSummary): string {
  const name = cart.customerName?.split(" ")[0] ?? "";
  const lines = cart.lines
    .slice(0, 5)
    .map((l) => `• ${l.qty}× ${l.slug}`)
    .join("\n");
  const total =
    cart.estimatedSubtotalCop != null
      ? formatMoney(cart.estimatedSubtotalCop)
      : null;
  return [
    name ? `Hola ${name},` : "Hola,",
    "Vi que dejaste un carrito en Gadget Technology. ¿Te ayudo a cerrarlo?",
    lines ? `\n${lines}` : "",
    total ? `\nEstimado: ${total}` : "",
    "\nSi querés, coordinamos entrega o resolvemos dudas del equipo.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function AbandonedCartsTable({
  carts,
}: {
  carts: AbandonedCartSummary[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-gt-border text-[11px] uppercase tracking-wide text-gt-text-muted">
            <th className="px-3 py-2 font-medium">Actividad</th>
            <th className="px-3 py-2 font-medium">Paso</th>
            <th className="px-3 py-2 font-medium">Ítems</th>
            <th className="px-3 py-2 font-medium">Estimado</th>
            <th className="px-3 py-2 font-medium">Contacto</th>
            <th className="px-3 py-2 font-medium">Acción</th>
          </tr>
        </thead>
        <tbody>
          {carts.map((cart) => {
            const e164 = cart.phone ? phoneToWa(cart.phone) : null;
            const wa = e164
              ? `https://wa.me/${e164}?text=${encodeURIComponent(recoveryMessage(cart))}`
              : null;
            return (
              <tr
                key={cart.id}
                className="border-b border-gt-border/60 align-top last:border-0"
              >
                <td className="px-3 py-3 text-gt-text-secondary">
                  <div className="font-medium text-foreground">
                    {whenLabel(cart.lastActivityAt)}
                  </div>
                  <div className="mt-0.5 text-xs text-gt-text-muted">
                    {cart.status === "abandoned" ? "Abandonado" : "Activo (stale)"}
                  </div>
                </td>
                <td className="px-3 py-3">{stepLabel(cart.checkoutStep)}</td>
                <td className="px-3 py-3">
                  <div className="font-medium">{cart.itemCount}</div>
                  <div className="mt-1 max-w-[220px] space-y-0.5 text-xs text-gt-text-muted">
                    {cart.lines.slice(0, 4).map((l) => (
                      <div key={l.slug}>
                        {l.qty}× {l.slug}
                      </div>
                    ))}
                    {cart.lines.length > 4 ? (
                      <div>+{cart.lines.length - 4} más</div>
                    ) : null}
                  </div>
                </td>
                <td className="px-3 py-3 font-medium">
                  {cart.estimatedSubtotalCop != null
                    ? formatMoney(cart.estimatedSubtotalCop)
                    : "—"}
                </td>
                <td className="px-3 py-3 text-xs">
                  {cart.customerName ? (
                    <div className="font-medium text-foreground">
                      {cart.customerName}
                    </div>
                  ) : null}
                  {cart.email ? <div>{cart.email}</div> : null}
                  {cart.phone ? <div>{cart.phone}</div> : null}
                  {!cart.email && !cart.phone ? (
                    <span className="text-gt-text-muted">Sin contacto aún</span>
                  ) : null}
                </td>
                <td className="px-3 py-3">
                  {wa ? (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-gt-yellow hover:underline"
                    >
                      WhatsApp
                    </a>
                  ) : (
                    <span className="text-xs text-gt-text-muted">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
