/**
 * Transactional order emails. Gadget Technology brand.
 * Black / orange / white. Inline styles only (Gmail / Outlook / Apple Mail).
 */

export interface MailLineItem {
  name: string;
  quantity: number;
  unitPriceLabel: string;
  lineTotalLabel: string;
}

export interface OrderJourneyStep {
  key: string;
  label: string;
  /** "done" | "current" | "upcoming" */
  state: "done" | "current" | "upcoming";
}

export interface OrderMailModel {
  brandName: string;
  siteUrl: string;
  customerFirstName: string;
  reference: string;
  headline: string;
  intro: string;
  statusLabel: string;
  journey: OrderJourneyStep[];
  items: MailLineItem[];
  /** Total a pagar (incluye envío). */
  subtotalLabel: string;
  /** Desglose sobre el total: productos, descuento, envío. */
  totalLines?: { label: string; value: string }[];
  /** Texto que la bandeja muestra junto al asunto (oculto en el cuerpo). */
  preheader?: string;
  paymentLabel?: string;
  shippingLines: string[];
  /** Extra lines for ops copy (email, phone, document). */
  metaLines?: string[];
  surveyUrl?: string;
  /** Botón principal opcional (ej. subir comprobante). Gana sobre la encuesta. */
  action?: { lead: string; label: string; url: string };
  supportHint: string;
  footerNote?: string;
  /** Slightly different greeting for the store inbox. */
  audience?: "customer" | "ops";
}

const C = {
  bg: "#080809",
  surface: "#111114",
  surfaceAlt: "#16161a",
  border: "#2a2a2e",
  orange: "#FF7800",
  orangeDim: "#cc5f00",
  white: "#ffffff",
  muted: "#a3a3a8",
  soft: "#d4d4d8",
} as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function itemRows(items: MailLineItem[]): string {
  return items
    .map(
      (item) => `
      <tr>
        <td style="padding:14px 0;border-bottom:1px solid ${C.border};font-size:14px;color:${C.white};vertical-align:top;">
          ${escapeHtml(item.name)}
          <div style="margin-top:5px;font-size:12px;color:${C.muted};">${item.quantity} × ${escapeHtml(item.unitPriceLabel)}</div>
        </td>
        <td style="padding:14px 0;border-bottom:1px solid ${C.border};font-size:14px;color:${C.soft};text-align:right;white-space:nowrap;vertical-align:top;font-weight:600;">
          ${escapeHtml(item.lineTotalLabel)}
        </td>
      </tr>`
    )
    .join("");
}

function renderJourney(steps: OrderJourneyStep[]): string {
  if (steps.length === 0) return "";

  const cells = steps
    .map((step, index) => {
      const isLast = index === steps.length - 1;
      const dot =
        step.state === "current"
          ? `<div style="width:14px;height:14px;border-radius:50%;background:${C.orange};border:2px solid ${C.orange};margin:0 auto;box-shadow:0 0 0 3px rgba(255,120,0,0.25);"></div>`
          : step.state === "done"
            ? `<div style="width:14px;height:14px;border-radius:50%;background:${C.orange};margin:0 auto;"></div>`
            : `<div style="width:14px;height:14px;border-radius:50%;background:${C.surface};border:2px solid ${C.border};margin:0 auto;"></div>`;

      const labelColor =
        step.state === "current"
          ? C.orange
          : step.state === "done"
            ? C.soft
            : C.muted;

      const connector = isLast
        ? ""
        : `<td style="width:8px;padding:0;vertical-align:top;padding-top:5px;">
            <div style="height:2px;background:${step.state === "upcoming" ? C.border : C.orangeDim};width:100%;"></div>
          </td>`;

      return `
        <td style="vertical-align:top;text-align:center;padding:0 2px;">
          ${dot}
          <div style="margin-top:8px;font-size:10px;line-height:1.25;letter-spacing:0.04em;text-transform:uppercase;color:${labelColor};font-weight:${step.state === "current" ? "700" : "500"};">
            ${escapeHtml(step.label)}
          </div>
        </td>
        ${connector}`;
    })
    .join("");

  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 28px;">
      <tr>
        <td style="background:${C.surfaceAlt};border:1px solid ${C.border};border-radius:10px;padding:18px 12px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>${cells}</tr>
          </table>
        </td>
      </tr>
    </table>`;
}

export function renderOrderStatusEmail(model: OrderMailModel): {
  html: string;
  text: string;
} {
  const isOps = model.audience === "ops";
  const name = escapeHtml(
    isOps ? "equipo" : model.customerFirstName.trim()
  );
  const shipping = model.shippingLines
    .filter(Boolean)
    .map((line) => escapeHtml(line))
    .join("<br/>");

  const meta =
    model.metaLines && model.metaLines.length > 0
      ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:22px;">
        <tr>
          <td style="padding-bottom:8px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${C.orange};font-weight:700;">
            Cliente
          </td>
        </tr>
        <tr>
          <td style="font-size:14px;line-height:1.55;color:${C.soft};">
            ${model.metaLines.map((line) => escapeHtml(line)).join("<br/>")}
          </td>
        </tr>
      </table>`
      : "";

  const actionBlock = model.action
    ? `
      <tr>
        <td style="padding:24px 0 8px;">
          <p style="margin:0 0 14px;font-size:14px;line-height:1.55;color:${C.soft};">
            ${escapeHtml(model.action.lead)}
          </p>
          <a href="${escapeHtml(model.action.url)}"
             style="display:inline-block;background:${C.orange};color:${C.bg};text-decoration:none;font-size:14px;font-weight:700;padding:12px 20px;border-radius:8px;">
            ${escapeHtml(model.action.label)}
          </a>
        </td>
      </tr>`
    : "";

  const surveyBlock = model.action
    ? actionBlock
    : model.surveyUrl
    ? `
      <tr>
        <td style="padding:24px 0 8px;">
          <p style="margin:0 0 14px;font-size:14px;line-height:1.55;color:${C.soft};">
            ¿Cómo te fue con la compra? Son dos toques y nos sirve mucho.
          </p>
          <a href="${escapeHtml(model.surveyUrl)}"
             style="display:inline-block;background:${C.orange};color:${C.bg};text-decoration:none;font-size:14px;font-weight:700;padding:12px 20px;border-radius:8px;">
            Contar experiencia
          </a>
        </td>
      </tr>`
    : "";

  const siteHost = model.siteUrl.replace(/^https?:\/\//, "");

  const breakdown = (model.totalLines ?? [])
    .map(
      (line) => `
                <tr>
                  <td style="padding-top:12px;font-size:13px;color:${C.muted};">${escapeHtml(line.label)}</td>
                  <td style="padding-top:12px;font-size:13px;color:${C.soft};text-align:right;white-space:nowrap;">${escapeHtml(line.value)}</td>
                </tr>`
    )
    .join("");

  // Relleno invisible: evita que la bandeja complete la vista previa con el resto del cuerpo.
  const preheader = model.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${C.bg};opacity:0;">${escapeHtml(model.preheader)}${"&#8199;&#847; ".repeat(40)}</div>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="color-scheme" content="dark"/>
  <meta name="supported-color-schemes" content="dark"/>
  <title>${escapeHtml(model.headline)}</title>
</head>
<body style="margin:0;padding:0;background:${C.bg};color:${C.white};font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
  ${preheader}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${C.bg};padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:${C.surface};border:1px solid ${C.border};border-radius:14px;overflow:hidden;">
          <tr>
            <td style="background:${C.bg};padding:0;">
              <div style="height:3px;background:${C.orange};line-height:3px;font-size:0;">&nbsp;</div>
            </td>
          </tr>
          <tr>
            <td style="background:${C.bg};padding:22px 28px 18px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:${C.orange};font-weight:700;">
                    ${escapeHtml(model.brandName)}
                  </td>
                  <td align="right">
                    <span style="display:inline-block;background:rgba(255,120,0,0.12);border:1px solid rgba(255,120,0,0.45);color:${C.orange};font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;padding:6px 10px;border-radius:999px;">
                      ${escapeHtml(model.statusLabel)}
                    </span>
                  </td>
                </tr>
              </table>
              <div style="margin-top:16px;font-size:24px;line-height:1.25;color:${C.white};font-weight:700;">
                ${escapeHtml(model.headline)}
              </div>
              <div style="margin-top:8px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;color:${C.muted};">
                ${escapeHtml(model.reference)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 28px;">
              ${renderJourney(model.journey)}

              <p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:${C.white};">
                ${name ? `Hola ${name},` : "Hola,"}
              </p>
              <p style="margin:0 0 26px;font-size:15px;line-height:1.55;color:${C.soft};">
                ${escapeHtml(model.intro)}
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td colspan="2" style="padding-bottom:10px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${C.orange};font-weight:700;">
                    Detalle del pedido
                  </td>
                </tr>
                ${itemRows(model.items)}
                ${breakdown}
                <tr>
                  <td style="padding-top:16px;font-size:14px;color:${C.muted};">${breakdown ? "Total a pagar" : "Total"}</td>
                  <td style="padding-top:16px;font-size:18px;font-weight:700;color:${C.orange};text-align:right;">
                    ${escapeHtml(model.subtotalLabel)}
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:28px;">
                <tr>
                  <td style="padding-bottom:8px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${C.orange};font-weight:700;">
                    Entrega
                  </td>
                </tr>
                <tr>
                  <td style="font-size:14px;line-height:1.55;color:${C.soft};">
                    ${shipping || "Sin dirección"}
                    ${
                      model.paymentLabel
                        ? `<div style="margin-top:10px;font-size:13px;color:${C.muted};">Pago: <span style="color:${C.white};">${escapeHtml(model.paymentLabel)}</span></div>`
                        : ""
                    }
                  </td>
                </tr>
                ${surveyBlock}
              </table>

              ${meta}

              <p style="margin:28px 0 0;font-size:13px;line-height:1.5;color:${C.muted};">
                ${escapeHtml(model.supportHint)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 22px;border-top:1px solid ${C.border};background:${C.bg};">
              <div style="font-size:12px;color:${C.muted};">
                ${escapeHtml(model.footerNote ?? `${model.brandName} · ${siteHost}`)}
              </div>
              <div style="margin-top:6px;font-size:11px;color:#6b6b70;">
                Este mensaje es transaccional · no es publicidad
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    `${model.brandName}`,
    model.headline,
    `Estado: ${model.statusLabel}`,
    model.reference,
    "",
    isOps || model.customerFirstName.trim() ? `Hola ${isOps ? "equipo" : model.customerFirstName.trim()},` : "Hola,",
    model.intro,
    "",
    "Progreso:",
    ...model.journey.map((step) => {
      const mark =
        step.state === "current" ? ">" : step.state === "done" ? "x" : "-";
      return `  [${mark}] ${step.label}`;
    }),
    "",
    "Detalle:",
    ...model.items.map(
      (i) => `- ${i.name} (${i.quantity} × ${i.unitPriceLabel}) = ${i.lineTotalLabel}`
    ),
    ...(model.totalLines ?? []).map((line) => `${line.label}: ${line.value}`),
    `Total: ${model.subtotalLabel}`,
    "",
    "Entrega:",
    ...model.shippingLines.filter(Boolean),
    model.paymentLabel ? `Pago: ${model.paymentLabel}` : "",
    ...(model.metaLines && model.metaLines.length > 0
      ? ["", "Cliente:", ...model.metaLines]
      : []),
    model.action
      ? `\n${model.action.lead}\n${model.action.label}: ${model.action.url}`
      : model.surveyUrl
        ? `\nContanos cómo te fue: ${model.surveyUrl}`
        : "",
    "",
    model.supportHint,
  ].filter((line) => line !== "");

  return { html, text: textLines.join("\n") };
}
