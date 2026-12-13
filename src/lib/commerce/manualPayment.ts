/**
 * Datos públicos de verificación manual (transferencia / Nequi).
 * Seguro en cliente: no hay secretos.
 */

export interface ManualPaymentPublicConfig {
  enabled: boolean;
  bank: string;
  accountType: string;
  accountNumber: string;
  holder: string;
  key: string;
  qrUrl: string | null;
}

function readPublic(name: string, fallback = ""): string {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : fallback;
}

export function getManualPaymentPublicConfig(): ManualPaymentPublicConfig {
  const enabledRaw = readPublic("NEXT_PUBLIC_MANUAL_PAYMENT_ENABLED", "1");
  const enabled =
    enabledRaw === "1" ||
    enabledRaw.toLowerCase() === "true" ||
    enabledRaw.toLowerCase() === "yes";

  const qrRaw = readPublic("NEXT_PUBLIC_MANUAL_PAYMENT_QR_URL");
  return {
    enabled,
    bank: readPublic("NEXT_PUBLIC_MANUAL_PAYMENT_BANK", "Por definir"),
    accountType: readPublic("NEXT_PUBLIC_MANUAL_PAYMENT_ACCOUNT_TYPE", "Ahorros"),
    accountNumber: readPublic(
      "NEXT_PUBLIC_MANUAL_PAYMENT_ACCOUNT_NUMBER",
      "000000"
    ),
    holder: readPublic("NEXT_PUBLIC_MANUAL_PAYMENT_HOLDER", "Por definir"),
    // Llave Bre-B / Nequi: opcional; vacía no se muestra.
    key: readPublic("NEXT_PUBLIC_MANUAL_PAYMENT_KEY"),
    qrUrl: qrRaw || null,
  };
}
