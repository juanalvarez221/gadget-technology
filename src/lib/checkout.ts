export type PaymentMethod = "cod" | "wompi" | "manual";

export type CheckoutStep = "cart" | "contact" | "delivery" | "payment" | "done";

export interface CheckoutForm {
  document: string;
  firstName: string;
  lastName: string;
  dial: string;
  phone: string;
  email: string;
  countryCode: string;
  region: string;
  city: string;
  address: string;
  address2: string;
  notes: string;
  payment: PaymentMethod;
}

export const EMPTY_CHECKOUT: CheckoutForm = {
  document: "",
  firstName: "",
  lastName: "",
  dial: "+57",
  phone: "",
  email: "",
  countryCode: "CO",
  region: "",
  city: "",
  address: "",
  address2: "",
  notes: "",
  payment: "manual",
};

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 12;
}

export function validateContact(form: CheckoutForm): Partial<Record<keyof CheckoutForm, string>> {
  const e: Partial<Record<keyof CheckoutForm, string>> = {};
  const docDigits = form.document.replace(/\D/g, "");
  if (docDigits.length < 6 || docDigits.length > 12) {
    e.document = "Cédula inválida";
  }
  if (form.firstName.trim().length < 2) e.firstName = "Requerido";
  if (form.lastName.trim().length < 2) e.lastName = "Requerido";
  if (!isValidPhone(form.phone)) e.phone = "Celular inválido";
  if (!isValidEmail(form.email)) e.email = "Correo inválido";
  return e;
}

export function validateDelivery(form: CheckoutForm): Partial<Record<keyof CheckoutForm, string>> {
  const e: Partial<Record<keyof CheckoutForm, string>> = {};
  if (!form.countryCode) e.countryCode = "Requerido";
  else if (form.countryCode.trim().toUpperCase() !== "CO") {
    e.countryCode = "Por ahora despachamos solo dentro de Colombia";
  }
  if (!form.region.trim()) e.region = "Requerido";
  if (!form.city.trim()) e.city = "Requerido";
  if (form.address.trim().length < 5) e.address = "Dirección incompleta";
  return e;
}

export interface PlacedOrder {
  id: string;
  createdAt: string;
  form: CheckoutForm;
  items: { slug: string; name: string; qty: number; price: number }[];
  /** Total cobrado (incluye envío). */
  subtotal: number;
  shippingCop?: number;
  shippingZone?: "valle_aburra" | "national";
  payment: PaymentMethod;
  manualPayment?: {
    bank: string;
    accountType: string;
    accountNumber: string;
    holder: string;
    key: string;
    qrUrl: string | null;
  };
  proofUploaded?: boolean;
  checkoutUrl?: string;
  couponCode?: string | null;
  discountCop?: number;
  merchandiseCop?: number;
  freeShipping?: boolean;
}
