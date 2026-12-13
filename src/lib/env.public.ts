export function getPublicEnv() {
  return {
    wompiPublicKey: process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY?.trim() || "",
    catalogProvider: (process.env.CATALOG_PROVIDER?.trim() || "seed") as
      | "seed"
      | "postgres",
    manualPayment: {
      enabled:
        (process.env.NEXT_PUBLIC_MANUAL_PAYMENT_ENABLED?.trim() || "1") === "1" ||
        (process.env.NEXT_PUBLIC_MANUAL_PAYMENT_ENABLED?.trim() || "")
          .toLowerCase() === "true",
      bank:
        process.env.NEXT_PUBLIC_MANUAL_PAYMENT_BANK?.trim() || "Por definir",
      accountType:
        process.env.NEXT_PUBLIC_MANUAL_PAYMENT_ACCOUNT_TYPE?.trim() || "Ahorros",
      accountNumber:
        process.env.NEXT_PUBLIC_MANUAL_PAYMENT_ACCOUNT_NUMBER?.trim() ||
        "000000",
      holder:
        process.env.NEXT_PUBLIC_MANUAL_PAYMENT_HOLDER?.trim() || "Por definir",
      key: process.env.NEXT_PUBLIC_MANUAL_PAYMENT_KEY?.trim() || "",
      qrUrl: process.env.NEXT_PUBLIC_MANUAL_PAYMENT_QR_URL?.trim() || "",
    },
  };
}
