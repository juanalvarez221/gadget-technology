"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  CreditCard,
  Lock,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
  User,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { CHECKOUT_COUNTRIES, getCountry } from "@/data/checkoutGeo";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import type { Product } from "@/data/products";
import {
  EMPTY_CHECKOUT,
  type CheckoutForm,
  type CheckoutStep,
  type PlacedOrder,
  validateContact,
  validateDelivery,
} from "@/lib/checkout";
import { createCheckoutOrder } from "@/lib/checkoutClient";
import { formatMoney } from "@/lib/formatMoney";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { useCart } from "@/hooks/useCart";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

type ColombiaDept = { id: number; departamento: string; ciudades: string[] };

const STEPS: {
  id: Exclude<CheckoutStep, "cart" | "done">;
  label: string;
  title: string;
  subtitle: string;
  icon: typeof User;
}[] = [
  {
    id: "contact",
    label: "Contacto",
    title: "¿Quién recibe el pedido?",
    subtitle: "Usamos estos datos para confirmar disponibilidad y coordinar entrega.",
    icon: User,
  },
  {
    id: "delivery",
    label: "Entrega",
    title: "¿Dónde lo enviamos?",
    subtitle: "Cobertura principal en Colombia. Ciudad y dirección exactas evitan retrasos.",
    icon: MapPin,
  },
  {
    id: "payment",
    label: "Pago",
    title: "Elegí cómo pagar",
    subtitle: "Contraentrega o Wompi. Cierre rápido, sin fricción innecesaria.",
    icon: CreditCard,
  },
];

function Field({
  label,
  error,
  children,
  className,
  hint,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
  hint?: string;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-foreground">{label}</span>
        {hint && <span className="font-mono text-[11px] text-gt-text-muted">{hint}</span>}
      </span>
      {children}
      {error && (
        <span className="block text-xs font-medium text-gt-error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}

const fieldClass =
  "h-12 rounded-xl border-gt-border bg-gt-surface text-sm text-foreground placeholder:text-gt-text-muted focus-visible:border-gt-yellow/40 focus-visible:ring-gt-yellow/40";

export function CheckoutExperience({
  wompiEnabled = false,
}: {
  /** Resolved server-side from PAYMENTS_PROVIDER + Wompi credentials. */
  wompiEnabled?: boolean;
}) {
  const router = useRouter();
  const { cart, count, setQty, remove, clear } = useCart();
  const catalog = useCatalogProducts();
  const stageRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState<Exclude<CheckoutStep, "cart" | "done">>("contact");
  const [form, setForm] = useState<CheckoutForm>(EMPTY_CHECKOUT);
  const [errors, setErrors] = useState<Partial<Record<keyof CheckoutForm, string>>>({});
  const [colombia, setColombia] = useState<ColombiaDept[]>([]);
  const [geoLoading, setGeoLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const country = getCountry(form.countryCode);

  const rows = useMemo(
    () =>
      cart
        .map((line) => {
          const product = catalog.find((p) => p.slug === line.slug);
          if (!product) return null;
          return { line, product };
        })
        .filter(Boolean) as {
        line: { slug: string; qty: number };
        product: Product;
      }[],
    [cart, catalog]
  );

  // Display-only estimate; the authoritative subtotal is recomputed server-side.
  const subtotal = rows.reduce((sum, r) => sum + r.product.price * r.line.qty, 0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/data/colombia-geo.json");
        const data = (await res.json()) as ColombiaDept[];
        if (!cancelled) setColombia(Array.isArray(data) ? data : []);
      } catch {
        if (!cancelled) setColombia([]);
      } finally {
        if (!cancelled) setGeoLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("gt-last-order");
      if (!raw) return;
      const parsed = JSON.parse(raw) as PlacedOrder;
      if (parsed?.id && parsed.items?.length) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from sessionStorage once
        setOrder(parsed);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const regions = useMemo(() => {
    if (country.usesColombiaJson) {
      return colombia.map((d) => d.departamento).sort((a, b) => a.localeCompare(b, "es"));
    }
    return country.regions.map((r) => r.name);
  }, [country, colombia]);

  const cities = useMemo(() => {
    if (!form.region) return [] as string[];
    if (country.usesColombiaJson) {
      const dept = colombia.find((d) => d.departamento === form.region);
      return [...(dept?.ciudades ?? [])].sort((a, b) => a.localeCompare(b, "es"));
    }
    const region = country.regions.find((r) => r.name === form.region);
    return region?.cities?.length ? [...region.cities] : [];
  }, [country, colombia, form.region]);

  const countryOptions = useMemo(
    () =>
      CHECKOUT_COUNTRIES.map((c) => ({
        value: c.code,
        label: `${c.flag} ${c.name}`,
        hint: c.dial,
      })),
    []
  );

  const regionOptions = useMemo(
    () => regions.map((r) => ({ value: r, label: r })),
    [regions]
  );

  const cityOptions = useMemo(
    () => cities.map((c) => ({ value: c, label: c })),
    [cities]
  );

  const patch = (partial: Partial<CheckoutForm>) => {
    setForm((prev) => ({ ...prev, ...partial }));
  };

  useGSAP(
    () => {
      const page = pageRef.current;
      if (!page) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          page.querySelectorAll("[data-checkout-enter]"),
          { autoAlpha: 0, y: 16 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.45,
            stagger: 0.06,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      });
      return () => mm.revert();
    },
    { scope: pageRef }
  );

  useGSAP(
    () => {
      const stage = stageRef.current;
      if (!stage || order) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          stage,
          { autoAlpha: 0, y: 12 },
          { autoAlpha: 1, y: 0, duration: 0.32, ease: "power3.out" }
        );
      });
      return () => mm.revert();
    },
    { dependencies: [step, order], revertOnUpdate: true }
  );

  const goNext = () => {
    if (step === "contact") {
      const e = validateContact(form);
      setErrors(e);
      if (Object.keys(e).length) return;
      setStep("delivery");
      return;
    }
    if (step === "delivery") {
      const e = validateDelivery(form);
      setErrors(e);
      if (Object.keys(e).length) return;
      setStep("payment");
    }
  };

  const placeOrder = async () => {
    setSubmitting(true);
    setSubmitError(null);

    try {
      const created = await createCheckoutOrder({
        items: rows.map(({ line, product }) => ({
          slug: product.slug,
          quantity: line.qty,
        })),
        form,
      });

      // Totals come from the server response, never from the local cart math.
      const placed: PlacedOrder = {
        id: created.reference,
        createdAt: new Date().toISOString(),
        form,
        items: created.items.map((item) => ({
          slug: item.slug,
          name: item.name,
          qty: item.quantity,
          price: item.unitPriceCop,
        })),
        subtotal: created.subtotalCop,
        payment: created.mode === "wompi" ? "wompi" : form.payment,
      };

      sessionStorage.setItem("gt-last-order", JSON.stringify(placed));

      if (created.mode === "wompi" && created.checkoutUrl) {
        window.location.href = created.checkoutUrl;
        return;
      }

      clear();
      setOrder(placed);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "No pudimos crear el pedido. Intentá de nuevo."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const stepIndex = STEPS.findIndex((s) => s.id === step);
  const activeStep = STEPS[stepIndex];

  if (order) {
    return (
      <CheckoutSuccessView
        order={order}
        onContinue={() => {
          sessionStorage.removeItem("gt-last-order");
          router.push("/catalog");
        }}
      />
    );
  }

  if (count === 0 || rows.length === 0) {
    return (
      <div className="mx-auto flex min-h-[70dvh] max-w-lg flex-col items-center justify-center px-4 py-20 text-center">
        <p className="type-kicker text-gt-yellow">Checkout</p>
        <h1 className="type-h2 mt-3 text-foreground">Tu carrito está vacío</h1>
        <p className="type-body-sm mt-3 max-w-prose text-gt-text-secondary">
          Sumá productos del catálogo para armar el pedido. El Inspector ya filtró opciones
          reales: solo falta elegir.
        </p>
        <Button asChild className="mt-8 min-h-12 px-6">
          <Link href="/catalog">Ir al catálogo</Link>
        </Button>
      </div>
    );
  }

  return (
    <div ref={pageRef} className="relative pb-24 lg:pb-16">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(245,196,0,0.08),transparent)]" />

      <div className="relative mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8 lg:pt-10">
        <div
          data-checkout-enter
          className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-gt-border pb-6"
        >
          <div>
            <Link
              href="/catalog"
              className="inline-flex min-h-11 items-center gap-2 text-sm text-gt-text-secondary transition hover:text-gt-yellow"
            >
              <ArrowLeft className="h-4 w-4" />
              Seguir comprando
            </Link>
            <h1 className="type-h2 mt-3 text-foreground">Checkout</h1>
            <p className="mt-1 text-sm text-gt-text-secondary">
              {count} {count === 1 ? "producto" : "productos"} · cierre guiado
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-gt-border bg-gt-surface/80 px-3 py-2 font-mono text-[11px] text-gt-text-secondary">
              <ShieldCheck className="h-3.5 w-3.5 text-gt-yellow" />
              Datos seguros
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-gt-border bg-gt-surface/80 px-3 py-2 font-mono text-[11px] text-gt-text-secondary">
              <Truck className="h-3.5 w-3.5 text-gt-yellow" />
              Envío coordinado
            </span>
          </div>
        </div>

        {/* Stepper */}
        <nav
          data-checkout-enter
          aria-label="Progreso del checkout"
          className="mb-8 grid grid-cols-3 gap-2 sm:gap-3"
        >
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const done = i < stepIndex;
            const active = s.id === step;
            return (
              <button
                key={s.id}
                type="button"
                disabled={i > stepIndex}
                onClick={() => {
                  if (i < stepIndex) setStep(s.id);
                }}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3 py-3 text-left transition sm:px-4",
                  active && "border-gt-yellow/50 bg-gt-yellow/10",
                  done && !active && "border-gt-success/30 bg-gt-success/5 cursor-pointer hover:border-gt-success/50",
                  !active && !done && "border-gt-border bg-gt-surface/40 opacity-70"
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                    active && "border-gt-yellow/40 text-gt-yellow",
                    done && !active && "border-gt-success/40 text-gt-success",
                    !active && !done && "border-gt-border text-gt-text-muted"
                  )}
                >
                  {done && !active ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-gt-text-muted">
                    0{i + 1}
                  </span>
                  <span
                    className={cn(
                      "block truncate text-sm font-semibold",
                      active ? "text-gt-yellow" : "text-foreground"
                    )}
                  >
                    {s.label}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-10">
          {/* Form column */}
          <section data-checkout-enter className="min-w-0">
            <header className="mb-6">
              <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {activeStep.title}
              </h2>
              <p className="mt-2 max-w-prose text-sm leading-relaxed text-gt-text-secondary">
                {activeStep.subtitle}
              </p>
            </header>

            <div
              ref={stageRef}
              className="rounded-2xl border border-gt-border bg-gt-surface/60 p-4 sm:p-6"
            >
              {step === "contact" && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Nombre" error={errors.firstName}>
                      <Input
                        className={fieldClass}
                        autoComplete="given-name"
                        value={form.firstName}
                        onChange={(e) => patch({ firstName: e.target.value })}
                        placeholder="Juan"
                      />
                    </Field>
                    <Field label="Apellidos" error={errors.lastName}>
                      <Input
                        className={fieldClass}
                        autoComplete="family-name"
                        value={form.lastName}
                        onChange={(e) => patch({ lastName: e.target.value })}
                        placeholder="Pérez"
                      />
                    </Field>
                  </div>

                  <Field label="Celular" error={errors.phone} hint="WhatsApp preferido">
                    <div className="flex gap-2">
                      <div className="inline-flex h-12 shrink-0 items-center rounded-xl border border-gt-border bg-gt-bg/60 px-3.5 font-mono text-sm text-gt-yellow">
                        {form.dial}
                      </div>
                      <Input
                        className={cn(fieldClass, "flex-1")}
                        inputMode="tel"
                        autoComplete="tel-national"
                        value={form.phone}
                        onChange={(e) =>
                          patch({ phone: e.target.value.replace(/[^\d\s-]/g, "") })
                        }
                        placeholder="300 123 4567"
                      />
                    </div>
                  </Field>

                  <Field label="Correo" error={errors.email}>
                    <Input
                      className={fieldClass}
                      type="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={(e) => patch({ email: e.target.value })}
                      placeholder="tu@correo.com"
                    />
                  </Field>
                </div>
              )}

              {step === "delivery" && (
                <div className="space-y-4">
                  <Field label="País" error={errors.countryCode}>
                    <SearchableSelect
                      options={countryOptions}
                      value={form.countryCode}
                      placeholder="Buscá o elegí un país…"
                      emptyMessage="No hay países con ese nombre"
                      onChange={(code) => {
                        const next = getCountry(code || "CO");
                        patch({
                          countryCode: next.code,
                          dial: next.dial,
                          region: "",
                          city: "",
                        });
                      }}
                      aria-invalid={Boolean(errors.countryCode)}
                    />
                  </Field>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={country.regionLabel} error={errors.region}>
                      <SearchableSelect
                        options={regionOptions}
                        value={form.region}
                        disabled={geoLoading && country.usesColombiaJson}
                        placeholder={
                          geoLoading && country.usesColombiaJson
                            ? "Cargando…"
                            : `Escribí tu ${country.regionLabel.toLowerCase()}…`
                        }
                        emptyMessage={`Sin ${country.regionLabel.toLowerCase()}s con ese nombre`}
                        onChange={(region) => {
                          patch({ region, city: "" });
                        }}
                        aria-invalid={Boolean(errors.region)}
                      />
                    </Field>

                    <Field label={country.cityLabel} error={errors.city}>
                      {cities.length > 0 || (country.usesColombiaJson && form.region) ? (
                        <SearchableSelect
                          options={cityOptions}
                          value={form.city}
                          disabled={!form.region}
                          placeholder={
                            form.region
                              ? `Escribí tu ${country.cityLabel.toLowerCase()}…`
                              : `Primero elegí ${country.regionLabel.toLowerCase()}`
                          }
                          emptyMessage={`Sin ${country.cityLabel.toLowerCase()}s con ese nombre`}
                          onChange={(city) => patch({ city })}
                          aria-invalid={Boolean(errors.city)}
                        />
                      ) : (
                        <Input
                          className={fieldClass}
                          value={form.city}
                          onChange={(e) => patch({ city: e.target.value })}
                          placeholder={country.cityLabel}
                          disabled={!form.region}
                          aria-invalid={Boolean(errors.city)}
                        />
                      )}
                    </Field>
                  </div>

                  <Field label="Dirección" error={errors.address}>
                    <Input
                      className={fieldClass}
                      autoComplete="street-address"
                      value={form.address}
                      onChange={(e) => patch({ address: e.target.value })}
                      placeholder="Calle 10 # 5-20"
                    />
                  </Field>

                  <Field label="Complemento" hint="Opcional">
                    <Input
                      className={fieldClass}
                      value={form.address2}
                      onChange={(e) => patch({ address2: e.target.value })}
                      placeholder="Apto, torre, referencia"
                    />
                  </Field>

                  <Field label="Notas de entrega" hint="Opcional">
                    <textarea
                      className={cn(fieldClass, "min-h-[100px] w-full resize-none px-3.5 py-3")}
                      value={form.notes}
                      onChange={(e) => patch({ notes: e.target.value })}
                      placeholder="Horario preferido, portería, referencias…"
                    />
                  </Field>
                </div>
              )}

              {step === "payment" && (
                <div className="space-y-4">
                  <div className="grid gap-3">
                    <button
                      type="button"
                      onClick={() => patch({ payment: "cod" })}
                      className={cn(
                        "flex w-full cursor-pointer items-start gap-4 rounded-xl border p-4 text-left transition duration-200",
                        form.payment === "cod"
                          ? "border-gt-yellow bg-gt-yellow/10"
                          : "border-gt-border hover:border-gt-border-accent"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border",
                          form.payment === "cod"
                            ? "border-gt-yellow/40 text-gt-yellow"
                            : "border-gt-border text-gt-text-secondary"
                        )}
                      >
                        <Banknote className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-base font-bold text-foreground">
                          Contraentrega
                        </span>
                        <span className="mt-1 block text-sm text-gt-text-secondary">
                          Pagás al recibir. Ideal si querés validar el producto en persona.
                        </span>
                      </span>
                      {form.payment === "cod" && (
                        <Check className="mt-1 h-5 w-5 shrink-0 text-gt-yellow" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => patch({ payment: "wompi" })}
                      className={cn(
                        "flex w-full cursor-pointer items-start gap-4 rounded-xl border p-4 text-left transition duration-200",
                        form.payment === "wompi"
                          ? "border-gt-yellow bg-gt-yellow/10"
                          : "border-gt-border hover:border-gt-border-accent"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border",
                          form.payment === "wompi"
                            ? "border-gt-yellow/40 text-gt-yellow"
                            : "border-gt-border text-gt-text-secondary"
                        )}
                      >
                        <CreditCard className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-base font-bold text-foreground">
                          Wompi
                        </span>
                        <span className="mt-1 block text-sm text-gt-text-secondary">
                          Tarjeta, PSE o Nequi
                          {!wompiEnabled && " · cierre por WhatsApp"}
                        </span>
                      </span>
                      {form.payment === "wompi" && (
                        <Check className="mt-1 h-5 w-5 shrink-0 text-gt-yellow" />
                      )}
                    </button>
                  </div>

                  <div className="rounded-xl border border-gt-border bg-gt-bg/40 px-4 py-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-gt-text-muted">
                      Resumen de entrega
                    </p>
                    <p className="mt-2 font-medium text-foreground">
                      {form.firstName} {form.lastName}
                    </p>
                    <p className="mt-1 text-sm text-gt-text-secondary">
                      {form.dial} {form.phone} · {form.email}
                    </p>
                    <p className="mt-1 text-sm text-gt-text-secondary">
                      {country.flag} {form.city}, {form.region} · {form.address}
                      {form.address2 ? `, ${form.address2}` : ""}
                    </p>
                  </div>

                  <p className="flex items-start gap-2 text-xs leading-relaxed text-gt-text-muted">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gt-yellow" />
                    Al confirmar, generamos tu referencia de pedido. El cierre final puede
                    coordinarse por WhatsApp con el equipo Gadget.
                  </p>
                </div>
              )}
            </div>

            {submitError && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-gt-error/40 bg-gt-error/10 px-4 py-3 text-sm text-gt-error"
              >
                {submitError}
              </p>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="outline"
                className="min-h-12 sm:w-auto"
                onClick={() => {
                  if (step === "contact") router.push("/catalog");
                  else if (step === "delivery") setStep("contact");
                  else setStep("delivery");
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                {step === "contact" ? "Volver al catálogo" : "Atrás"}
              </Button>

              {step !== "payment" ? (
                <Button type="button" className="min-h-12 flex-1" onClick={goNext}>
                  Continuar
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  className="min-h-12 flex-1"
                  disabled={submitting || rows.length === 0}
                  onClick={() => void placeOrder()}
                >
                  {submitting
                    ? "Procesando…"
                    : form.payment === "wompi" && wompiEnabled
                      ? "Pagar con Wompi"
                      : "Confirmar pedido"}
                </Button>
              )}
            </div>
          </section>

          {/* Order summary */}
          <aside data-checkout-enter className="lg:sticky lg:top-28 lg:self-start">
            <div className="overflow-hidden rounded-2xl border border-gt-border-accent bg-gt-surface">
              <div className="border-b border-gt-border px-5 py-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-gt-yellow">
                  Tu pedido
                </p>
                <p className="mt-1 font-display text-lg font-bold text-foreground">
                  Resumen
                </p>
              </div>

              <ul className="max-h-[min(50dvh,22rem)] space-y-0 overflow-y-auto">
                {rows.map(({ line, product }) => (
                  <li
                    key={product.slug}
                    className="flex gap-3 border-b border-gt-border/70 px-5 py-4"
                  >
                    <Link
                      href={`/product/${product.slug}`}
                      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white"
                    >
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        sizes="64px"
                        className="object-contain p-1.5"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/product/${product.slug}`}
                        className="line-clamp-2 text-sm font-medium leading-snug text-foreground transition hover:text-gt-yellow"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-1 font-mono text-sm font-semibold text-gt-yellow">
                        {formatMoney(product.price * line.qty)}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="inline-flex items-center rounded-lg border border-gt-border">
                          <button
                            type="button"
                            className="inline-flex h-9 w-9 items-center justify-center text-gt-text-secondary transition hover:text-gt-yellow"
                            aria-label="Restar"
                            onClick={() => setQty(product.slug, line.qty - 1)}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-7 text-center font-mono text-xs">
                            {line.qty}
                          </span>
                          <button
                            type="button"
                            className="inline-flex h-9 w-9 items-center justify-center text-gt-text-secondary transition hover:text-gt-yellow"
                            aria-label="Sumar"
                            onClick={() => setQty(product.slug, line.qty + 1)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gt-text-muted transition hover:bg-gt-surface-elevated hover:text-red-400"
                          aria-label={`Quitar ${product.name}`}
                          onClick={() => remove(product.slug)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="space-y-3 px-5 py-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gt-text-secondary">Subtotal</span>
                  <span className="font-mono font-medium text-foreground">
                    {formatMoney(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gt-text-secondary">Envío</span>
                  <span className="font-mono text-xs text-gt-text-muted">
                    Se confirma al coordinar
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-t border-gt-border pt-3">
                  <span className="text-sm font-medium text-foreground">Total estimado</span>
                  <span className="font-mono text-2xl font-bold text-gt-yellow">
                    {formatMoney(subtotal)}
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-4 text-center text-xs leading-relaxed text-gt-text-muted">
              El Inspector validó specs reales. Este checkout cierra el pedido correcto — no el
              más caro.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

function CheckoutSuccessView({
  order,
  onContinue,
}: {
  order: PlacedOrder;
  onContinue: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const catalog = useCatalogProducts();
  const country = getCountry(order.form.countryCode);
  const paymentLabel = order.payment === "cod" ? "Contraentrega" : "Wompi";
  const placedAt = new Date(order.createdAt);
  const placedLabel = Number.isNaN(placedAt.getTime())
    ? null
    : placedAt.toLocaleString("es-CO", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });

  const lineItems = useMemo(
    () =>
      order.items.map((item) => {
        const product = catalog.find((p) => p.slug === item.slug);
        return {
          ...item,
          image: product?.image ?? null,
          lineTotal: item.price * item.qty,
        };
      }),
    [order.items, catalog]
  );

  const wa = buildWhatsAppUrl({
    type: "cart",
    items: order.items.map((i) => ({
      name: i.name,
      qty: i.qty,
      price: i.price,
    })),
    order: {
      id: order.id,
      payment: order.payment,
      firstName: order.form.firstName,
      lastName: order.form.lastName,
      dial: order.form.dial,
      phone: order.form.phone,
      email: order.form.email,
      country: country.name,
      region: order.form.region,
      city: order.form.city,
      address: order.form.address,
      address2: order.form.address2 || undefined,
      notes: order.form.notes || undefined,
    },
  });

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          root.querySelectorAll("[data-success-el]"),
          { autoAlpha: 0, y: 14 },
          { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.06, ease: "power3.out" }
        );
      });
      return () => mm.revert();
    },
    { scope: rootRef }
  );

  return (
    <div
      ref={rootRef}
      className="mx-auto flex min-h-[75dvh] max-w-lg flex-col justify-center px-4 py-12 sm:py-16"
    >
      <header data-success-el className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gt-success/40 bg-gt-success/15 text-gt-success">
          <Check className="h-6 w-6" strokeWidth={2.5} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Pedido en proceso
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-gt-text-secondary">
            <span className="text-gt-yellow">{order.id}</span>
            {placedLabel ? (
              <>
                <span className="text-gt-border" aria-hidden>
                  ·
                </span>
                <span>{placedLabel}</span>
              </>
            ) : null}
          </div>
        </div>
      </header>

      <section
        data-success-el
        className="mt-8 overflow-hidden rounded-2xl border border-gt-border bg-gt-surface/80"
        aria-label="Detalle de la compra"
      >
        <div className="border-b border-gt-border px-4 py-3 sm:px-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-gt-text-muted">
            Productos
          </p>
        </div>

        <ul className="divide-y divide-gt-border/70">
          {lineItems.map((item) => (
            <li key={item.slug} className="flex gap-3 px-4 py-3.5 sm:gap-4 sm:px-5">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-gt-border bg-gt-bg/60">
                {item.image ? (
                  <Image
                    src={item.image}
                    alt=""
                    fill
                    sizes="56px"
                    className="object-contain p-1"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-gt-text-muted">
                    <Truck className="h-4 w-4" aria-hidden />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                <p className="mt-0.5 font-mono text-xs text-gt-text-muted">
                  {item.qty} × {formatMoney(item.price)}
                </p>
              </div>
              <p className="shrink-0 font-mono text-sm font-medium text-foreground">
                {formatMoney(item.lineTotal)}
              </p>
            </li>
          ))}
        </ul>

        <div className="space-y-3 border-t border-gt-border px-4 py-4 sm:px-5">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gt-yellow" aria-hidden />
            <div className="min-w-0 text-sm">
              <p className="font-medium text-foreground">
                {order.form.firstName} {order.form.lastName}
              </p>
              <p className="mt-0.5 text-gt-text-secondary">
                {order.form.address}
                {order.form.address2 ? `, ${order.form.address2}` : ""}
              </p>
              <p className="text-gt-text-secondary">
                {order.form.city}, {order.form.region}
              </p>
              <p className="mt-1 font-mono text-xs text-gt-text-muted">
                +{order.form.dial} {order.form.phone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {order.payment === "cod" ? (
              <Banknote className="h-4 w-4 shrink-0 text-gt-yellow" aria-hidden />
            ) : (
              <CreditCard className="h-4 w-4 shrink-0 text-gt-yellow" aria-hidden />
            )}
            <p className="text-sm text-gt-text-secondary">{paymentLabel}</p>
          </div>
        </div>

        <div className="flex items-baseline justify-between border-t border-gt-border bg-gt-bg/40 px-4 py-4 sm:px-5">
          <span className="text-sm font-medium text-gt-text-secondary">Total</span>
          <span className="font-mono text-xl font-bold tracking-tight text-gt-yellow">
            {formatMoney(order.subtotal)}
          </span>
        </div>
      </section>

      <div data-success-el className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button asChild className="min-h-12 flex-1">
          <a href={wa} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </a>
        </Button>
        <Button type="button" variant="outline" className="min-h-12 flex-1" onClick={onContinue}>
          Seguir comprando
        </Button>
      </div>
    </div>
  );
}
