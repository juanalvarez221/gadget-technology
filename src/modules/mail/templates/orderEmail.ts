/**
 * Lightweight HTML builders for transactional mail.
 * Inline styles only — works in Gmail / Outlook / Apple Mail.
 */

export interface MailLineItem {
  name: string;
  quantity: number;
  unitPriceLabel: string;
  lineTotalLabel: string;
}

export interface OrderMailModel {
  brandName: string;
  siteUrl: string;
  customerFirstName: string;
  reference: string;
  headline: string;
  intro: string;
  items: MailLineItem[];
  subtotalLabel: string;
  paymentLabel?: string;
  shippingLines: string[];
  surveyUrl?: string;
  supportHint: string;
  footerNote?: string;
}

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
        <td style="padding:12px 0;border-bottom:1px solid #ececec;font-size:14px;color:#111;vertical-align:top;">
          ${escapeHtml(item.name)}
          <div style="margin-top:4px;font-size:12px;color:#6b6b6b;">${item.quantity} × ${escapeHtml(item.unitPriceLabel)}</div>
        </td>
        <td style="padding:12px 0;border-bottom:1px solid #ececec;font-size:14px;color:#111;text-align:right;white-space:nowrap;vertical-align:top;">
          ${escapeHtml(item.lineTotalLabel)}
        </td>
      </tr>`
    )
    .join("");
}

export function renderOrderStatusEmail(model: OrderMailModel): {
  html: string;
  text: string;
} {
  const name = escapeHtml(model.customerFirstName || "hola");
  const shipping = model.shippingLines
    .filter(Boolean)
    .map((line) => escapeHtml(line))
    .join("<br/>");

  const surveyBlock = model.surveyUrl
    ? `
      <tr>
        <td style="padding:24px 0 8px;">
          <p style="margin:0 0 12px;font-size:14px;line-height:1.55;color:#333;">
            ¿Cómo te fue con la compra? Son dos toques y nos sirve mucho.
          </p>
          <a href="${escapeHtml(model.surveyUrl)}"
             style="display:inline-block;background:#111;color:#f5c400;text-decoration:none;font-size:14px;font-weight:600;padding:12px 18px;border-radius:8px;">
            Contar experiencia
          </a>
        </td>
      </tr>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${escapeHtml(model.headline)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f2;color:#111;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f2;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e6e6e3;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background:#0a0a0a;padding:20px 28px;">
              <div style="font-size:13px;letter-spacing:0.08em;text-transform:uppercase;color:#f5c400;font-weight:600;">
                ${escapeHtml(model.brandName)}
              </div>
              <div style="margin-top:10px;font-size:22px;line-height:1.25;color:#fff;font-weight:600;">
                ${escapeHtml(model.headline)}
              </div>
              <div style="margin-top:8px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;color:#bdbdbd;">
                ${escapeHtml(model.reference)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#222;">
                Hola ${name},
              </p>
              <p style="margin:0 0 24px;font-size:15px;line-height:1.55;color:#333;">
                ${escapeHtml(model.intro)}
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding-bottom:8px;font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#888;font-weight:600;">
                    Detalle
                  </td>
                </tr>
                ${itemRows(model.items)}
                <tr>
                  <td style="padding-top:14px;font-size:14px;color:#555;">Total</td>
                  <td style="padding-top:14px;font-size:16px;font-weight:700;color:#111;text-align:right;">
                    ${escapeHtml(model.subtotalLabel)}
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:28px;">
                <tr>
                  <td style="padding-bottom:8px;font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#888;font-weight:600;">
                    Entrega
                  </td>
                </tr>
                <tr>
                  <td style="font-size:14px;line-height:1.55;color:#333;">
                    ${shipping || "—"}
                    ${
                      model.paymentLabel
                        ? `<div style="margin-top:8px;font-size:13px;color:#666;">Pago: ${escapeHtml(model.paymentLabel)}</div>`
                        : ""
                    }
                  </td>
                </tr>
                ${surveyBlock}
              </table>

              <p style="margin:28px 0 0;font-size:13px;line-height:1.5;color:#666;">
                ${escapeHtml(model.supportHint)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 22px;border-top:1px solid #ececec;font-size:12px;color:#8a8a8a;">
              ${escapeHtml(model.footerNote ?? `${model.brandName} · ${model.siteUrl.replace(/^https?:\/\//, "")}`)}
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
    model.reference,
    "",
    `Hola ${model.customerFirstName || ""},`.trim(),
    model.intro,
    "",
    "Detalle:",
    ...model.items.map(
      (i) => `- ${i.name} (${i.quantity} × ${i.unitPriceLabel}) = ${i.lineTotalLabel}`
    ),
    `Total: ${model.subtotalLabel}`,
    "",
    "Entrega:",
    ...model.shippingLines.filter(Boolean),
    model.paymentLabel ? `Pago: ${model.paymentLabel}` : "",
    model.surveyUrl ? `\nContanos cómo te fue: ${model.surveyUrl}` : "",
    "",
    model.supportHint,
  ].filter((line) => line !== "");

  return { html, text: textLines.join("\n") };
}
