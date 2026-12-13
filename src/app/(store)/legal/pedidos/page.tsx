import { PageShell } from "@/components/shared/PageShell";
import { PolicyDocument, PolicySection } from "@/components/legal/PolicyDocument";
import { SITE_NAME } from "@/lib/constants";
import { WHATSAPP_NUMBER } from "@/lib/whatsapp";
import Link from "next/link";
import { formatMoney } from "@/lib/formatMoney";
import { COD_VALLE_ABURRA_CITY_LABELS } from "@/lib/commerce/codCoverage";
import { SHIPPING_ETA, SHIPPING_FEES_COP } from "@/lib/commerce/shipping";

const COD_CITIES = COD_VALLE_ABURRA_CITY_LABELS.join(", ");
const MANUAL_RESERVATION_HOURS = 48;

export const metadata = {
  title: "Política de pedidos",
  description:
    "Costo de envío, contraentrega en el Valle de Aburrá, pago por transferencia y condiciones de compra en Gadget Technology.",
  alternates: { canonical: "/legal/pedidos" },
};

const UPDATED = "Diciembre 2026";

export default function PedidosPolicyPage() {
  return (
    <PageShell>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <PolicyDocument activeTab="pedidos" title="Política de pedidos" updatedAt={UPDATED}>
          <PolicySection title="Confirmación del pedido">
            <p>
              Al finalizar la compra recibís una referencia (GT-…). Con esa referencia y tu cédula
              podés consultar el estado en{" "}
              <Link href="/pedido" className="text-gt-yellow transition hover:text-gt-yellow-hover">
                seguimiento de pedido
              </Link>
              . Te avisamos por correo cada vez que el pedido avanza.
            </p>
          </PolicySection>

          <PolicySection id="envios" title="Cobertura y costo de envío">
            <p>Despachamos a todo Colombia. El costo se suma al total antes de pagar:</p>
            <ul>
              <li>
                <strong className="text-foreground">Valle de Aburrá</strong> ({COD_CITIES}):{" "}
                {formatMoney(SHIPPING_FEES_COP.valle_aburra)} por pedido.
              </li>
              <li>
                <strong className="text-foreground">Resto de Colombia:</strong>{" "}
                {formatMoney(SHIPPING_FEES_COP.national)} por pedido.
              </li>
              <li>Por ahora no hacemos envíos fuera de Colombia desde la web.</li>
            </ul>
          </PolicySection>

          <PolicySection title="Tiempos de entrega">
            <ul>
              <li>
                <strong className="text-foreground">Valle de Aburrá:</strong>{" "}
                {SHIPPING_ETA.valle_aburra}, según disponibilidad.
              </li>
              <li>
                <strong className="text-foreground">Otras ciudades:</strong>{" "}
                {SHIPPING_ETA.national}, sujeto a cobertura de la transportadora. El plazo corre
                desde que confirmamos el pago.
              </li>
              <li>
                Equipos de alto valor o bajo stock pueden requerir tiempo adicional; te avisamos
                antes de despachar.
              </li>
            </ul>
          </PolicySection>

          <PolicySection id="contraentrega" title="Pago contraentrega">
            <p>
              Disponible únicamente en el Valle de Aburrá: {COD_CITIES}. Pagás en efectivo al
              recibir, después de revisar el empaque y el producto.
            </p>
            <ul>
              <li>Solo en los municipios listados (Antioquia).</li>
              <li>Requiere dirección exacta y un celular donde te podamos ubicar.</li>
              <li>Fuera de esa cobertura el pago es por transferencia antes del despacho.</li>
            </ul>
          </PolicySection>

          <PolicySection id="transferencia" title="Pago por transferencia bancaria">
            <p>
              Disponible en todo el país. Al crear el pedido te mostramos la cuenta del local y el
              valor exacto a transferir (productos + envío). Después subís el comprobante.
            </p>
            <ul>
              <li>
                Separamos el stock de tu pedido por{" "}
                {Math.round(MANUAL_RESERVATION_HOURS)} horas mientras llega el pago.
              </li>
              <li>
                El equipo confirma el pago cuando el dinero figura en la cuenta; la captura sola
                no basta. Si el comprobante no se puede validar, te escribimos el motivo y podés
                subir otro.
              </li>
              <li>
                Solo transferí a la cuenta que aparece en el checkout. {SITE_NAME} nunca te va a
                pedir pagar a otra cuenta ni por otro canal.
              </li>
              <li>Escribí la referencia del pedido en el concepto cuando tu banco lo permita.</li>
            </ul>
          </PolicySection>

          <PolicySection id="tarjeta" title="Pago con tarjeta">
            <p>
              El pago con tarjeta, PSE y billeteras por pasarela está pausado temporalmente. Si
              necesitás otro medio, escribinos por WhatsApp.
            </p>
          </PolicySection>

          <PolicySection title="Seguimiento y recepción">
            <p>
              Compartimos guía o estado del despacho por WhatsApp. Datos incorrectos o ausencia en
              domicilio pueden generar reintentos con costo adicional.
            </p>
          </PolicySection>

          <PolicySection id="retracto" title="Derecho de retracto">
            <p>
              En compras a distancia tenés 5 días hábiles desde la entrega para retractarte (Ley 1480
              de 2011, art. 47). El producto debe estar sin uso, completo y en su empaque original.
              Los costos de transporte de la devolución corren por tu cuenta y te reembolsamos el
              valor pagado dentro de los 30 días calendario siguientes.
            </p>
          </PolicySection>

          <PolicySection title="Garantía e incidencias">
            <p>
              Productos con garantía del fabricante. Si hay novedad en el empaque o falla reportada
              en las primeras 48 horas, escríbenos al{" "}
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                className="text-gt-yellow transition hover:text-gt-yellow-hover"
                target="_blank"
                rel="noopener noreferrer"
              >
                +57 {WHATSAPP_NUMBER.slice(2)}
              </a>
              . Evaluamos cambio, garantía o devolución según el caso.
            </p>
          </PolicySection>
        </PolicyDocument>
      </div>
    </PageShell>
  );
}
