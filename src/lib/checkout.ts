export type PaymentMethod = "cod" | "wompi";

export type CheckoutStep = "cart" | "contact" | "delivery" | "payment" | "done";

export interface CheckoutForm {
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
  payment: "cod",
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
  if (form.firstName.trim().length < 2) e.firstName = "Requerido";
  if (form.lastName.trim().length < 2) e.lastName = "Requerido";
  if (!isValidPhone(form.phone)) e.phone = "Celular inválido";
  if (!isValidEmail(form.email)) e.email = "Correo inválido";
  return e;
}

export function validateDelivery(form: CheckoutForm): Partial<Record<keyof CheckoutForm, string>> {
  const e: Partial<Record<keyof CheckoutForm, string>> = {};
  if (!form.countryCode) e.countryCode = "Requerido";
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
  subtotal: number;
  payment: PaymentMethod;
}
