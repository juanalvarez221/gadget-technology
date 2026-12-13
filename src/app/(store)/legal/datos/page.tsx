import { PageShell } from "@/components/shared/PageShell";
import { PolicyDocument, PolicySection } from "@/components/legal/PolicyDocument";
import { SITE_NAME } from "@/lib/constants";
import { WHATSAPP_NUMBER } from "@/lib/whatsapp";

export const metadata = {
  title: "Política de tratamiento de datos",
  description:
    "Conoce cómo Gadget Technology trata y protege tus datos personales al usar la tienda y la asesoría del Inspector.",
  alternates: { canonical: "/legal/datos" },
};

const UPDATED = "Octubre 2026";

export default function DatosPolicyPage() {
  return (
    <PageShell>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <PolicyDocument
          activeTab="datos"
          title="Política de tratamiento de datos"
          updatedAt={UPDATED}
        >
          <PolicySection title="Responsable del tratamiento">
            <p>
              <strong className="text-foreground">{SITE_NAME}</strong>, con operación en Medellín,
              Colombia, es responsable del tratamiento de los datos personales que nos proporciones
              al navegar el sitio, solicitar asesoría o gestionar un pedido.
            </p>
          </PolicySection>

          <PolicySection title="Datos que podemos recopilar">
            <ul>
              <li>Nombre, teléfono y ciudad cuando nos contactas por WhatsApp o asesoría.</li>
              <li>Preferencias de compra, presupuesto y uso del equipo para orientarte mejor.</li>
              <li>Mensajes del chat con el Inspector, para prestar la asesoría y dar seguimiento comercial por personal autorizado.</li>
              <li>Dirección y datos de entrega al confirmar un pedido.</li>
              <li>Datos técnicos básicos de navegación, si autorizás analítica: páginas vistas, tiempo en cada ficha o categoría, y productos que aparecen en pantalla. Son identificadores opacos, no tu nombre ni tu documento.</li>
            </ul>
          </PolicySection>

          <PolicySection title="Finalidad del tratamiento">
            <ul>
              <li>Prestar asesoría tecnológica y responder consultas comerciales.</li>
              <li>Permitir que el equipo de tienda revise el historial de asesorías para dar seguimiento.</li>
              <li>Procesar pedidos, coordinar envíos y dar seguimiento postventa.</li>
              <li>Cumplir obligaciones legales, contables y de garantía.</li>
              <li>Mejorar la experiencia del sitio y la calidad del servicio, con métricas de uso solo si diste autorización en el aviso de cookies.</li>
            </ul>
          </PolicySection>

          <PolicySection id="cookies" title="Cookies">
            <p>
              Distinguimos dos grupos. Las cookies <strong className="text-foreground">necesarias</strong>{" "}
              hacen funcionar el carrito, el inicio de sesión y el chat con el Inspector. Sin ellas
              la tienda no puede operar.
            </p>
            <p>
              Las cookies de <strong className="text-foreground">analítica</strong> miden qué páginas
              se visitan y cuánto tiempo se mira cada producto o categoría. Sirven para ordenar el
              catálogo y detectar fichas que no se entienden. No las activamos hasta que aceptás el
              aviso. Podés elegir “Solo necesarias” o cambiar la preferencia en el pie de página
              (Cookies).
            </p>
            <p>
              No usamos publicidad de terceros ni vendemos esos identificadores. La analítica vive
              en nuestros servidores, con retención limitada.
            </p>
          </PolicySection>

          <PolicySection title="Tus derechos">
            <p>
              De acuerdo con la normativa colombiana de protección de datos, puedes solicitar
              acceso, actualización, rectificación o supresión de tu información, así como revocar
              autorizaciones cuando aplique.
            </p>
            <p>
              Escríbenos por WhatsApp al{" "}
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                className="text-gt-yellow transition hover:text-gt-yellow-hover"
                target="_blank"
                rel="noopener noreferrer"
              >
                +57 {WHATSAPP_NUMBER.slice(2)}
              </a>{" "}
              indicando tu solicitud. Responderemos en un plazo razonable.
            </p>
          </PolicySection>

          <PolicySection title="Conservación y seguridad">
            <p>
              Conservamos los datos solo el tiempo necesario para las finalidades descritas o lo
              exigido por ley. Aplicamos medidas razonables de seguridad para evitar acceso no
              autorizado, pérdida o uso indebido.
            </p>
          </PolicySection>

          <PolicySection title="Transferencia a terceros">
            <p>
              Podemos compartir datos con transportadoras, pasarelas de pago o proveedores
              tecnológicos estrictamente para cumplir tu pedido o operar el sitio. No vendemos ni
              alquilamos tu información personal.
            </p>
          </PolicySection>
        </PolicyDocument>
      </div>
    </PageShell>
  );
}
