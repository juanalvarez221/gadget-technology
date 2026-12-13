"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  TicketPercent,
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
import { getOrderPresentation } from "@/modules/commerce/orderDisplay";
import {
  COD_COVERAGE_HINT,
  isCodEligibleLocation,
} from "@/lib/commerce/codCoverage";
import { getManualPaymentPublicConfig } from "@/lib/commerce/manualPayment";
import {
  SHIPPING_FEES_COP,
  allowedPaymentMethods,
  isShippableCountry,
  quoteShipping,
} from "@/lib/commerce/shipping";
import {
  isValidDocument,
  normalizeDocument,
  type ReturningProfile,
} from "@/lib/checkoutIdentity";
import { createCheckoutOrder, fetchCheckoutPaymentStatus, previewCheckoutCoupon, submitWompiWebCheckout, type CheckoutCouponPreview } from "@/lib/checkoutClient";
import { formatMoney } from "@/lib/formatMoney";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { useCart } from "@/hooks/useCart";
import { cn } from "@/lib/cn";
import { ReturningCustomerDialog } from "@/components/cart/ReturningCustomerDialog";
import { ManualPaymentPanel } from "@/components/cart/ManualPaymentPanel";
import { trackAnalyticsEvents } from "@/lib/analytics/client";
import { syncCartSnapshot } from "@/lib/cartSnapshotClient";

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
    subtitle:
      "La cédula te identifica. Si ya compraste, confirmás el celular y autocompletamos. Siempre podés editar.",
    icon: User,
  },
  {
    id: "delivery",
    label: "Entrega",
    title: "¿Dónde lo enviamos?",
    subtitle: `Despachamos a toda Colombia. Envío Valle de Aburrá ${formatMoney(SHIPPING_FEES_COP.valle_aburra)}; resto del país ${formatMoney(SHIPPING_FEES_COP.national)}.`,
    icon: MapPin,
  },
  {
    id: "payment",
    label: "Pago",
    title: "Elegí cómo pagar",
    subtitle: "Transferencia bancaria en todo el país, o contraentrega en el Valle de Aburrá.",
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
  /** True when Wompi public key + integrity secret are configured. */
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
  const [orderReady, setOrderReady] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [leavingToWompi, setLeavingToWompi] = useState(false);
  const [couponDraft, setCouponDraft] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<CheckoutCouponPreview | null>(null);
  const [returningOpen, setReturningOpen] = useState(false);
  const [identityState, setIdentityState] = useState<
    "idle" | "probing" | "new" | "returning" | "unlocked" | "skipped"
  >("idle");
  const lastProbedDoc = useRef<string>("");
  const probeAbort = useRef<AbortController | null>(null);

  const country = getCountry(form.countryCode);
  const manualPaymentEnabled = getManualPaymentPublicConfig().enabled;

  const codEligible = useMemo(
    () =>
      isCodEligibleLocation({
        countryCode: form.countryCode,
        region: form.region,
        city: form.city,
      }),
    [form.countryCode, form.region, form.city]
  );

  const shippingQuote = useMemo(
    () =>
      form.city.trim() && form.region.trim()
        ? quoteShipping(
            {
              countryCode: form.countryCode,
              region: form.region,
              city: form.city,
            },
            { freeShipping: Boolean(appliedCoupon?.freeShipping) }
          )
        : null,
    [form.countryCode, form.region, form.city, appliedCoupon?.freeShipping]
  );

  const paymentMethods = useMemo(
    () =>
      allowedPaymentMethods(codEligible ? "valle_aburra" : "national", {
        wompiEnabled,
        manualEnabled: manualPaymentEnabled,
      }),
    [codEligible, wompiEnabled, manualPaymentEnabled]
  );

  useEffect(() => {
    if (paymentMethods.length === 0) return;
    if (!paymentMethods.includes(form.payment)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- keep payment inside what the zone allows
      setForm((prev) =>
        paymentMethods.includes(prev.payment)
          ? prev
          : { ...prev, payment: paymentMethods[0]! }
      );
    }
  }, [paymentMethods, form.payment]);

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
  const merchandiseEstimate = appliedCoupon
    ? appliedCoupon.payableCop
    : subtotal;
  const payableEstimate = merchandiseEstimate + (shippingQuote?.feeCop ?? 0);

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
      if (raw) {
        const parsed = JSON.parse(raw) as PlacedOrder;
        if (parsed?.id && parsed.items?.length) {
          // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from sessionStorage once
          setOrder(parsed);
        }
      }
    } catch {
      /* ignore */
    } finally {
      setOrderReady(true);
    }
  }, []);

  // Funnel + recoverable snapshot when entering checkout with items.
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (checkoutTracked.current || cart.length === 0) return;
    checkoutTracked.current = true;
    trackAnalyticsEvents([{ kind: "checkout_start" }]);
    void syncCartSnapshot({
      lines: cart.map((l) => ({ slug: l.slug, qty: l.qty })),
      checkoutStep: "contact",
      source: "checkout",
    });
  }, [cart]);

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
      CHECKOUT_COUNTRIES.filter((c) => isShippableCountry(c.code)).map((c) => ({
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

  const applyCoupon = async () => {
    const code = couponDraft.trim();
    if (!code) {
      setCouponError("Escribí el código del cupón.");
      return;
    }
    setCouponBusy(true);
    setCouponError(null);
    try {
      const preview = await previewCheckoutCoupon({
        code,
        items: rows.map(({ line, product }) => ({
          slug: product.slug,
          quantity: line.qty,
        })),
        document: form.document,
      });
      setAppliedCoupon(preview);
      setCouponDraft(preview.code);
    } catch (error) {
      setAppliedCoupon(null);
      setCouponError(
        error instanceof Error ? error.message : "No pudimos validar el cupón."
      );
    } finally {
      setCouponBusy(false);
    }
  };

  const appliedCode = appliedCoupon?.code ?? null;
  const cartKey = rows.map((r) => `${r.product.slug}:${r.line.qty}`).join(",");

  useEffect(() => {
    if (!appliedCode) return;
    let cancelled = false;
    void previewCheckoutCoupon({
      code: appliedCode,
      items: rows.map(({ line, product }) => ({
        slug: product.slug,
        quantity: line.qty,
      })),
      document: form.document,
    })
      .then((preview) => {
        if (!cancelled) setAppliedCoupon(preview);
      })
      .catch(() => {
        if (!cancelled) {
          setAppliedCoupon(null);
          setCouponError("El cupón ya no aplica a este carrito.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [appliedCode, cartKey, form.document, rows]);

  const applyReturningProfile = (profile: ReturningProfile) => {
    setForm((prev) => ({
      ...prev,
      firstName: profile.firstName || prev.firstName,
      lastName: profile.lastName || prev.lastName,
      email: profile.email || prev.email,
      dial: profile.dial || prev.dial,
      phone: profile.phone || prev.phone,
      countryCode: profile.countryCode || prev.countryCode,
      region: profile.region || prev.region,
      city: profile.city || prev.city,
      address: profile.address || prev.address,
      address2: profile.address2 || prev.address2,
      notes: profile.notes || prev.notes,
    }));
    setErrors({});
    setIdentityState("unlocked");
  };

  const probeDocument = async (rawDocument: string) => {
    const document = normalizeDocument(rawDocument);
    if (!isValidDocument(document)) {
      setIdentityState("idle");
      return;
    }
    if (document === lastProbedDoc.current && identityState !== "idle") return;

    probeAbort.current?.abort();
    const controller = new AbortController();
    probeAbort.current = controller;
    lastProbedDoc.current = document;
    setIdentityState("probing");

    try {
      const res = await fetch("/api/checkout/identity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ action: "probe", document }),
      });
      const data = (await res.json().catch(() => null)) as {
        returning?: boolean;
      } | null;
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setIdentityState("idle");
        return;
      }
      if (data?.returning) {
        setIdentityState("returning");
        setReturningOpen(true);
      } else {
        setIdentityState("new");
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setIdentityState("idle");
    }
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
      void syncCartSnapshot({
        lines: cart.map((l) => ({ slug: l.slug, qty: l.qty })),
        checkoutStep: "delivery",
        source: "contact",
        email: form.email,
        phone: form.phone,
        customerName: `${form.firstName} ${form.lastName}`.trim(),
      });
      setStep("delivery");
      return;
    }
    if (step === "delivery") {
      const e = validateDelivery(form);
      setErrors(e);
      if (Object.keys(e).length) return;
      void syncCartSnapshot({
        lines: cart.map((l) => ({ slug: l.slug, qty: l.qty })),
        checkoutStep: "payment",
        source: "checkout",
        email: form.email,
        phone: form.phone,
        customerName: `${form.firstName} ${form.lastName}`.trim(),
      });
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
        couponCode: appliedCoupon?.code ?? null,
      });

      if (form.payment === "wompi") {
        const canOpenWompi =
          created.mode === "wompi" &&
          (Boolean(created.checkoutFields && Object.keys(created.checkoutFields).length) ||
            Boolean(created.checkoutUrl));
        if (!canOpenWompi) {
          throw new Error(
            created.notice ||
              "No pudimos abrir la pasarela de Wompi. Probá de nuevo o elegí otro medio de pago."
          );
        }
      }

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
        shippingCop: created.shippingCop ?? 0,
        shippingZone: created.shippingZone,
        payment:
          created.mode === "wompi"
            ? "wompi"
            : created.mode === "manual"
              ? "manual"
              : form.payment,
        checkoutUrl: created.checkoutUrl,
        couponCode: created.couponCode ?? appliedCoupon?.code ?? null,
        discountCop: created.discountCop ?? 0,
        merchandiseCop: created.merchandiseCop ?? created.subtotalCop,
        freeShipping: Boolean(created.freeShipping),
        manualPayment: created.manualPayment
          ? {
              bank: created.manualPayment.bank,
              accountType: created.manualPayment.accountType,
              accountNumber: created.manualPayment.accountNumber,
              holder: created.manualPayment.holder,
              key: created.manualPayment.key,
              qrUrl: created.manualPayment.qrUrl,
            }
          : undefined,
      };

      sessionStorage.setItem("gt-last-order", JSON.stringify(placed));

      trackAnalyticsEvents([
        {
          kind: "checkout_complete",
          props: { reference: created.reference, mode: created.mode },
        },
      ]);

      void syncCartSnapshot({
        lines: [],
        checkoutStep: "payment",
        source: "checkout",
        email: form.email,
        phone: form.phone,
        customerName: `${form.firstName} ${form.lastName}`.trim(),
        markConverted: true,
      });

      if (created.mode === "wompi") {
        clear();
        setLeavingToWompi(true);
        if (created.checkoutUrl) {
          window.location.assign(created.checkoutUrl);
          return;
        }
        if (created.checkoutFields && Object.keys(created.checkoutFields).length) {
          submitWompiWebCheckout(created.checkoutFields);
          return;
        }
        setLeavingToWompi(false);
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

  if (!orderReady && !order) {
    return (
      <div
        className="mx-auto flex min-h-[70dvh] max-w-lg flex-col items-center justify-center px-4 py-20 text-center"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <Loader2 className="h-7 w-7 animate-spin text-gt-yellow" aria-hidden />
        <p className="mt-4 text-sm text-gt-text-secondary">Cargando tu pedido</p>
      </div>
    );
  }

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
          Sumá productos del catálogo para armar el pedido, o pedile una recomendación al
          Inspector.
        </p>
        <div className="mt-8 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
          <Button asChild className="min-h-12 px-6">
            <Link href="/catalog">Ir al catálogo</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-12 px-6">
            <Link href="/advisor">Hablar con el Inspector</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div ref={pageRef} className="relative pb-24 lg:pb-16">
      {leavingToWompi ? <WompiRedirectOverlay /> : null}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(255,120,0,0.08),transparent)]" />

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
                  <Field
                    label="Cédula / documento"
                    error={errors.document}
                    hint="Identificador único"
                  >
                    <Input
                      className={fieldClass}
                      inputMode="numeric"
                      autoComplete="off"
                      value={form.document}
                      onChange={(e) => {
                        const next = e.target.value.replace(/[^\d.\s-]/g, "");
                        const normalized = normalizeDocument(next);
                        patch({ document: normalized });
                        if (
                          lastProbedDoc.current &&
                          normalized !== lastProbedDoc.current
                        ) {
                          lastProbedDoc.current = "";
                          setIdentityState("idle");
                        }
                      }}
                      onBlur={() => void probeDocument(form.document)}
                      placeholder="1234567890"
                      aria-invalid={Boolean(errors.document)}
                    />
                  </Field>

                  {identityState === "unlocked" ? (
                    <div className="rounded-xl border border-gt-yellow/30 bg-gt-yellow/10 px-3.5 py-3 text-sm">
                      <p className="font-medium text-gt-yellow">
                        Identidad confirmada
                      </p>
                      <p className="mt-0.5 text-gt-text-secondary">
                        Autocompletamos tus datos. Editá lo que haya cambiado
                        (celular, dirección, correo…); la cédula se mantiene.
                      </p>
                    </div>
                  ) : null}

                  {identityState === "new" ? (
                    <p className="text-xs text-gt-text-muted">
                      Primera compra con esta cédula. Completá tus datos una vez
                      y la próxima te reconocemos.
                    </p>
                  ) : null}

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
                  {!codEligible ? (
                    <p className="rounded-xl border border-gt-border bg-gt-bg/40 px-4 py-3 text-sm text-gt-text-secondary">
                      {COD_COVERAGE_HINT} Para {form.city || "tu ciudad"} el pago es
                      por transferencia bancaria antes del despacho.
                    </p>
                  ) : null}
                  <div className="grid gap-3">
                    {codEligible ? (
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
                            Pagás en efectivo al recibir, después de revisar el
                            producto. Envío Valle de Aburrá:{" "}
                            {formatMoney(SHIPPING_FEES_COP.valle_aburra)}.
                          </span>
                        </span>
                        {form.payment === "cod" && (
                          <Check className="mt-1 h-5 w-5 shrink-0 text-gt-yellow" />
                        )}
                      </button>
                    ) : null}

                    {manualPaymentEnabled ? (
                      <button
                        type="button"
                        onClick={() => patch({ payment: "manual" })}
                        className={cn(
                          "flex w-full cursor-pointer items-start gap-4 rounded-xl border p-4 text-left transition duration-200",
                          form.payment === "manual"
                            ? "border-gt-yellow bg-gt-yellow/10"
                            : "border-gt-border hover:border-gt-border-accent"
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border",
                            form.payment === "manual"
                              ? "border-gt-yellow/40 text-gt-yellow"
                              : "border-gt-border text-gt-text-secondary"
                          )}
                        >
                          <Landmark className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-display text-base font-bold text-foreground">
                            Transferencia bancaria
                          </span>
                          <span className="mt-1 block text-sm text-gt-text-secondary">
                            Te mostramos la cuenta, transferís el total exacto y
                            subís el comprobante. Despachamos cuando vemos el
                            dinero en la cuenta.
                          </span>
                        </span>
                        {form.payment === "manual" && (
                          <Check className="mt-1 h-5 w-5 shrink-0 text-gt-yellow" />
                        )}
                      </button>
                    ) : null}

                    {wompiEnabled ? (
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
                            "relative mt-0.5 h-11 w-[4.75rem] shrink-0 overflow-hidden rounded-xl border",
                            form.payment === "wompi"
                              ? "border-gt-yellow/40"
                              : "border-gt-border"
                          )}
                        >
                          <Image
                            src="/payments/wompi.png"
                            alt=""
                            fill
                            sizes="76px"
                            className="object-cover"
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-display text-base font-bold text-foreground">
                            Wompi
                          </span>
                          <span className="mt-1 block text-sm text-gt-text-secondary">
                            (Bancolombia, Nequi, Tarjeta, PSE)
                          </span>
                        </span>
                        {form.payment === "wompi" && (
                          <Check className="mt-1 h-5 w-5 shrink-0 text-gt-yellow" />
                        )}
                      </button>
                    ) : null}
                  </div>

                  <div className="rounded-xl border border-gt-border bg-gt-bg/40 px-4 py-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-gt-text-muted">
                      Resumen de entrega
                    </p>
                    <p className="mt-2 font-medium text-foreground">
                      {form.firstName} {form.lastName}
                    </p>
                    <p className="mt-1 text-sm text-gt-text-secondary">
                      CC {form.document} · {form.dial} {form.phone}
                    </p>
                    <p className="mt-1 text-sm text-gt-text-secondary">{form.email}</p>
                    <p className="mt-1 text-sm text-gt-text-secondary">
                      {country.flag} {form.city}, {form.region} · {form.address}
                      {form.address2 ? `, ${form.address2}` : ""}
                    </p>
                  </div>

                  <div className="rounded-xl border border-gt-border bg-gt-surface/80 px-4 py-4">
                    <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                      <TicketPercent className="h-4 w-4 text-gt-yellow" aria-hidden />
                      Cupón
                    </p>
                    <p className="mt-1 text-xs text-gt-text-muted">
                      Descuento en productos, o envío gratis. El % y los pesos no se
                      aplican al flete.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <Input
                        className={cn(fieldClass, "uppercase")}
                        value={couponDraft}
                        onChange={(e) => {
                          setCouponDraft(e.target.value.toUpperCase());
                          setCouponError(null);
                        }}
                        placeholder="VERANO10"
                        maxLength={24}
                        autoComplete="off"
                        disabled={couponBusy}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        className="h-12 shrink-0"
                        disabled={couponBusy}
                        onClick={() => void applyCoupon()}
                      >
                        {couponBusy ? "…" : "Aplicar"}
                      </Button>
                    </div>
                    {appliedCoupon ? (
                      <p className="mt-2 text-sm text-gt-success">
                        {appliedCoupon.code} aplicado
                        {appliedCoupon.discountCop > 0
                          ? `: −${formatMoney(appliedCoupon.discountCop)} en productos`
                          : ""}
                        {appliedCoupon.freeShipping ? ". Envío gratis." : "."}
                        <button
                          type="button"
                          className="ml-2 text-xs text-gt-text-muted underline"
                          onClick={() => {
                            setAppliedCoupon(null);
                            setCouponDraft("");
                          }}
                        >
                          Quitar
                        </button>
                      </p>
                    ) : null}
                    {couponError ? (
                      <p className="mt-2 text-xs text-gt-error" role="alert">
                        {couponError}
                      </p>
                    ) : null}
                  </div>

                  <p className="flex items-start gap-2 text-xs leading-relaxed text-gt-text-muted">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gt-yellow" />
                    Al confirmar generamos tu referencia de pedido. Solo pedimos pagos a la
                    cuenta que te mostramos aquí; nunca te vamos a pedir transferir a otra.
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
                      : form.payment === "manual"
                        ? `Crear pedido · ${formatMoney(payableEstimate)}`
                        : "Confirmar pedido contraentrega"}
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
                {appliedCoupon && appliedCoupon.discountCop > 0 ? (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gt-text-secondary">
                      Cupón {appliedCoupon.code}
                    </span>
                    <span className="font-mono font-medium text-gt-success">
                      −{formatMoney(appliedCoupon.discountCop)}
                    </span>
                  </div>
                ) : null}
                <div className="flex items-start justify-between gap-3 text-sm">
                  <span className="text-gt-text-secondary">
                    Envío
                    {shippingQuote ? (
                      <span className="block text-[11px] text-gt-text-muted">
                        {shippingQuote.label} · {shippingQuote.eta}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      "font-mono",
                      shippingQuote
                        ? "font-medium text-foreground"
                        : "text-xs text-gt-text-muted"
                    )}
                  >
                    {!shippingQuote
                      ? "Según tu ciudad"
                      : shippingQuote.waivedByCoupon
                        ? "Gratis con cupón"
                        : formatMoney(shippingQuote.feeCop)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-t border-gt-border pt-3">
                  <span className="text-sm font-medium text-foreground">
                    {shippingQuote ? "Total a pagar" : "Total sin envío"}
                  </span>
                  <span className="font-mono text-2xl font-bold text-gt-yellow">
                    {formatMoney(payableEstimate)}
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-4 text-center text-xs leading-relaxed text-gt-text-muted">
              El Inspector validó specs reales. Este checkout cierra el pedido correcto, no el
              más caro.
            </p>
          </aside>
        </div>
      </div>

      <ReturningCustomerDialog
        open={returningOpen}
        onOpenChange={setReturningOpen}
        document={form.document}
        dial={form.dial}
        onUnlocked={applyReturningProfile}
        onSkip={() => setIdentityState("skipped")}
      />
    </div>
  );
}

const WOMPI_POLL_ATTEMPTS = 60;
const WOMPI_POLL_MS = 2000;

function wompiReturnIdFromSearch(): string | null {
  if (typeof window === "undefined") return null;
  const id = new URLSearchParams(window.location.search).get("id")?.trim() ?? "";
  return id || null;
}

function orderWhatsAppUrl(order: PlacedOrder): string {
  const country = getCountry(order.form.countryCode);
  return buildWhatsAppUrl({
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
}

function WompiRedirectOverlay() {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gt-bg/92 px-4 backdrop-blur-md"
      role="status"
      aria-live="assertive"
      aria-busy="true"
    >
      <div className="w-full max-w-sm rounded-2xl border border-gt-border bg-gt-surface/95 p-8 text-center shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-gt-yellow/35 bg-gt-yellow/10 text-gt-yellow">
          <Loader2 className="h-7 w-7 animate-spin" aria-hidden />
        </div>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-gt-yellow">
          Pago seguro
        </p>
        <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
          Abriendo Wompi
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-gt-text-secondary">
          Te llevamos a la pasarela oficial. No cierres esta pestaña.
        </p>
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
  const wompiReturnedId = wompiReturnIdFromSearch();
  const [wompiLive, setWompiLive] = useState<"waiting" | "paid" | "failed">(
    order.payment === "wompi" ? "waiting" : "paid"
  );
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const paymentLabel =
    order.payment === "cod"
      ? "Contraentrega"
      : order.payment === "manual"
        ? "Transferencia bancaria"
        : "Wompi";
  const successStatus =
    order.payment === "cod"
      ? "confirmed"
      : wompiLive === "paid"
        ? "confirmed"
        : wompiLive === "failed"
          ? "cancelled"
          : "pending_payment";
  const successView = getOrderPresentation(successStatus, {
    method: order.payment,
    proofUrl: order.proofUploaded ? "/uploaded" : null,
    providerStatus:
      wompiLive === "paid"
        ? "approved"
        : wompiLive === "failed"
          ? "declined"
          : null,
  });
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

  const wa = useMemo(() => orderWhatsAppUrl(order), [order]);

  useEffect(() => {
    if (order.payment !== "wompi") return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;

    const tick = async () => {
      attempts += 1;
      try {
        const snapshot = await fetchCheckoutPaymentStatus(
          order.id,
          wompiReturnedId
        );
        if (cancelled) return;
        if (snapshot?.paid) {
          setWompiLive("paid");
          return;
        }
        if (snapshot?.failed) {
          setWompiLive("failed");
          return;
        }
      } catch {
        /* keep waiting; webhook may still arrive */
      }
      if (cancelled) return;
      if (attempts >= WOMPI_POLL_ATTEMPTS) {
        setPollTimedOut(true);
        return;
      }
      timer = setTimeout(() => {
        void tick();
      }, WOMPI_POLL_MS);
    };

    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [order.id, order.payment, wompiReturnedId]);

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
    { scope: rootRef, dependencies: [wompiLive] }
  );

  if (order.payment === "wompi" && wompiLive === "waiting") {
    return (
      <WompiConfirmingScreen
        order={order}
        wa={wa}
        returnedFromWompi={Boolean(wompiReturnedId)}
        timedOut={pollTimedOut}
      />
    );
  }

  if (order.payment === "wompi" && wompiLive === "failed") {
    return <WompiFailedScreen order={order} wa={wa} />;
  }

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
            {successView.checkoutTitle}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-gt-text-secondary">
            {successView.checkoutHint}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-gt-text-secondary">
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
            ) : order.payment === "manual" ? (
              <Landmark className="h-4 w-4 shrink-0 text-gt-yellow" aria-hidden />
            ) : (
              <CreditCard className="h-4 w-4 shrink-0 text-gt-yellow" aria-hidden />
            )}
            <p className="text-sm text-gt-text-secondary">{paymentLabel}</p>
          </div>
          {order.couponCode ? (
            <div className="flex items-center gap-3">
              <TicketPercent className="h-4 w-4 shrink-0 text-gt-yellow" aria-hidden />
              <p className="text-sm text-gt-text-secondary">
                Cupón {order.couponCode}
                {order.discountCop
                  ? ` (−${formatMoney(order.discountCop)} en productos)`
                  : ""}
                {order.freeShipping ? ". Envío gratis." : ""}
              </p>
            </div>
          ) : null}
        </div>

        {typeof order.shippingCop === "number" ? (
          <div className="flex items-center justify-between border-t border-gt-border px-4 py-3 text-sm sm:px-5">
            <span className="text-gt-text-secondary">
              Envío
              {order.shippingZone === "valle_aburra"
                ? " · Valle de Aburrá"
                : order.shippingZone === "national"
                  ? " · nacional"
                  : ""}
            </span>
            <span className="font-mono text-foreground">
              {order.shippingCop > 0 ? formatMoney(order.shippingCop) : "Gratis"}
            </span>
          </div>
        ) : null}

        <div className="flex items-baseline justify-between border-t border-gt-border bg-gt-bg/40 px-4 py-4 sm:px-5">
          <span className="text-sm font-medium text-gt-text-secondary">Total</span>
          <span className="font-mono text-xl font-bold tracking-tight text-gt-yellow">
            {formatMoney(order.subtotal)}
          </span>
        </div>
      </section>

      {order.payment === "manual" && order.manualPayment ? (
        <div data-success-el className="mt-6">
          <ManualPaymentPanel
            reference={order.id}
            document={order.form.document}
            subtotalCop={order.subtotal}
            details={order.manualPayment}
            initialProofUploaded={Boolean(order.proofUploaded)}
          />
        </div>
      ) : null}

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

function WompiConfirmingScreen({
  order,
  wa,
  returnedFromWompi,
  timedOut,
}: {
  order: PlacedOrder;
  wa: string;
  returnedFromWompi: boolean;
  timedOut: boolean;
}) {
  return (
    <div className="mx-auto flex min-h-[75dvh] max-w-lg flex-col justify-center px-4 py-12 sm:py-16">
      <div
        className="rounded-2xl border border-gt-border bg-gt-surface/90 px-5 py-10 text-center sm:px-8"
        role="status"
        aria-live="polite"
        aria-busy={!timedOut}
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-gt-yellow/35 bg-gt-yellow/10 text-gt-yellow">
          <Loader2 className="h-7 w-7 animate-spin" aria-hidden />
        </div>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-gt-yellow">
          Wompi
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          Confirmando tu pago
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-gt-text-secondary">
          {timedOut
            ? "Todavía no nos llega la confirmación. Si ya pagaste, esperá un momento o escribinos. Si no alcanzaste a pagar, podés volver a Wompi."
            : returnedFromWompi
              ? "Estamos esperando la confirmación oficial de Wompi. Esto suele tardar unos segundos. No cierres esta pestaña."
              : "Te vamos a llevar a Wompi. Cuando el cobro quede aprobado, acá vas a ver la compra exitosa."}
        </p>
        <div className="mt-6 space-y-2 rounded-xl border border-gt-border bg-gt-bg/50 px-4 py-4 text-left">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-gt-text-muted">Referencia</span>
            <span className="font-mono text-xs text-gt-yellow">{order.id}</span>
          </div>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-gt-text-muted">Total</span>
            <span className="font-mono font-medium text-foreground">
              {formatMoney(order.subtotal)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        {!returnedFromWompi && order.checkoutUrl ? (
          <Button asChild className="min-h-12 w-full">
            <a href={order.checkoutUrl} rel="noopener noreferrer">
              <CreditCard className="h-4 w-4" />
              Ir a pagar en Wompi
            </a>
          </Button>
        ) : null}
        {timedOut && order.checkoutUrl ? (
          <Button asChild className="min-h-12 w-full">
            <a href={order.checkoutUrl} rel="noopener noreferrer">
              <CreditCard className="h-4 w-4" />
              Volver a Wompi
            </a>
          </Button>
        ) : null}
        <Button asChild variant="outline" className="min-h-12 w-full">
          <a href={wa} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </a>
        </Button>
      </div>
    </div>
  );
}

function WompiFailedScreen({
  order,
  wa,
}: {
  order: PlacedOrder;
  wa: string;
}) {
  return (
    <div className="mx-auto flex min-h-[75dvh] max-w-lg flex-col justify-center px-4 py-12 sm:py-16">
      <div className="rounded-2xl border border-gt-border bg-gt-surface/90 px-5 py-10 text-center sm:px-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-gt-error/40 bg-gt-error/10 text-gt-error">
          <AlertCircle className="h-7 w-7" aria-hidden />
        </div>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-gt-text-muted">
          Wompi
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          El pago no se completó
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-gt-text-secondary">
          Wompi no aprobó el cobro. Podés intentar de nuevo o escribirnos para coordinar otro
          medio.
        </p>
        <p className="mt-4 font-mono text-xs text-gt-yellow">{order.id}</p>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        {order.checkoutUrl ? (
          <Button asChild className="min-h-12 w-full">
            <a href={order.checkoutUrl} rel="noopener noreferrer">
              <CreditCard className="h-4 w-4" />
              Intentar de nuevo en Wompi
            </a>
          </Button>
        ) : null}
        <Button asChild variant="outline" className="min-h-12 w-full">
          <a href={wa} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </a>
        </Button>
      </div>
    </div>
  );
}
