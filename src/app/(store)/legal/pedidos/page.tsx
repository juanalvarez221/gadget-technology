import { PageShell } from "@/components/shared/PageShell";
import { PolicyDocument, PolicySection } from "@/components/legal/PolicyDocument";
import { SITE_NAME } from "@/lib/constants";
import { WHATSAPP_NUMBER } from "@/lib/whatsapp";

export const metadata = {
  title: "Política de pedidos",
  description:
    "Envíos, pagos, contraentrega, tarjeta y condiciones de compra en Gadget Technology.",
  alternates: { canonical: "/legal/pedidos" },
};

const UPDATED = "Julio 2026";

export default function PedidosPolicyPage() {
  return (
    <PageShell>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <PolicyDocument activeTab="pedidos" title="Política de pedidos" updatedAt={UPDATED}>
          <PolicySection title="Confirmación del pedido">
            <p>
              Todo pedido en {SITE_NAME} se confirma por WhatsApp con disponibilidad, precio final,
              método de pago y tiempo estimado de entrega antes del despacho.
            </p>
          </PolicySection>

          <PolicySection title="Cobertura de envío">
            <p>
              Realizamos envíos a nivel nacional en Colombia. El costo y plazo se definen según tu
              ciudad y el tipo de producto al cerrar la compra.
            </p>
          </PolicySection>

          <PolicySection title="Tiempos de entrega">
            <ul>
              <li>
                <strong className="text-foreground">Medellín y área metropolitana:</strong> 1 a 3
                días hábiles, según disponibilidad.
              </li>
              <li>
                <strong className="text-foreground">Otras ciudades:</strong> 3 a 8 días hábiles,
                sujeto a cobertura de la transportadora.
              </li>
              <li>
                Equipos de alto valor o bajo stock pueden requerir tiempo adicional; te avisamos
                antes de confirmar.
              </li>
            </ul>
          </PolicySection>

          <PolicySection id="contraentrega" title="Pago contraentrega">
            <p>
              Disponible en ciudades con cobertura habilitada. Pagas al recibir, previa validación
              del pedido por nuestro equipo.
            </p>
            <ul>
              <li>Sujeto a ciudad, monto y tipo de producto.</li>
              <li>Requiere dirección exacta y teléfono de contacto.</li>
              <li>Verifica empaque y producto antes de pagar.</li>
              <li>
                Sin cobertura contraentrega: pago anticipado con tarjeta u opciones acordadas por
                WhatsApp.
              </li>
            </ul>
          </PolicySection>

          <PolicySection id="tarjeta" title="Pago con tarjeta">
            <p>
              Tarjeta débito y crédito mediante pasarelas certificadas. La transacción es cifrada;{" "}
              {SITE_NAME} no almacena los datos completos de tu tarjeta.
            </p>
            <ul>
              <li>Cobro confirmado antes del despacho, salvo acuerdo distinto.</li>
              <li>Comprobante de pago y guía de seguimiento incluidos.</li>
              <li>Pedidos inusuales pueden requerir verificación adicional.</li>
              <li>Disputas según políticas de la entidad financiera y normativa vigente.</li>
            </ul>
          </PolicySection>

          <PolicySection title="Seguimiento y recepción">
            <p>
              Compartimos guía o estado del despacho por WhatsApp. Datos incorrectos o ausencia en
              domicilio pueden generar reintentos con costo adicional.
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
