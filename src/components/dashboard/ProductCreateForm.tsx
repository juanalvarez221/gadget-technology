"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { Input } from "@/components/ui/input";
import { OpsActionButton } from "@/components/dashboard/ops";
import { persistSaveAck } from "@/components/dashboard/OpsSaveAck";
import { ProductImageField } from "@/components/dashboard/ProductImageField";
import { ProductGalleryField } from "@/components/dashboard/ProductGalleryField";
import type {
  CategoryAdminRow,
  InventoryHubProduct,
} from "@/lib/dashboard/queries.server";
import {
  createProductAction,
  updateProductAction,
} from "@/modules/admin/catalog/catalogActions.server";
import {
  enrichProductDraftAction,
  publishDraftProductAction,
} from "@/modules/admin/catalog/productEnrichActions.server";
import { INITIAL_ENRICH_ACTION_STATE } from "@/modules/admin/catalog/productEnrichActionState";
import {
  INITIAL_CATALOG_ACTION_STATE,
  type CatalogActionState,
} from "@/modules/admin/catalog/catalogActionState";
import {
  PRODUCT_CERTAINTY,
  PRODUCT_CONDITIONS,
  PRODUCT_USAGE_PROFILES,
  PRODUCT_VARIANTS,
} from "@/modules/admin/catalog/catalogSchemas";
import { formatMoney, parseCopInput } from "@/lib/formatMoney";

interface ProductFormProps {
  categories: readonly Pick<CategoryAdminRow, "slug" | "name">[];
  product?: InventoryHubProduct | null;
  defaultCategory?: string | null;
  onSuccess?: () => void;
}

const CONDITION_LABELS: Record<(typeof PRODUCT_CONDITIONS)[number], string> = {
  new: "Nuevo",
  refurbished: "Reacondicionado",
};

const USAGE_LABELS: Record<(typeof PRODUCT_USAGE_PROFILES)[number], string> = {
  gaming: "Gaming",
  office: "Oficina",
  creator: "Creación",
  business: "Empresa",
  general: "General",
};

const CERTAINTY_LABELS: Record<(typeof PRODUCT_CERTAINTY)[number], string> = {
  alto: "Alta",
  medio: "Media",
  condicionado: "Condicionada",
};

const VARIANT_LABELS: Record<(typeof PRODUCT_VARIANTS)[number], string> = {
  standard: "Estándar",
  recommended: "Recomendado",
  anchor: "Referencia",
};

function formatOpsDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function ProductDbFacts({ product }: { product: InventoryHubProduct }) {
  const specs =
    product.filterSpecs && Object.keys(product.filterSpecs).length > 0
      ? JSON.stringify(product.filterSpecs, null, 2)
      : "—";
  const rows: Array<{ label: string; value: string }> = [
    { label: "ID", value: product.id },
    { label: "Estado", value: product.status },
    { label: "URL", value: product.slug },
    { label: "SKU", value: product.sku ?? "—" },
    { label: "Marca", value: product.brand },
    { label: "Categoría", value: product.category },
    {
      label: "Condición",
      value: product.condition === "refurbished" ? "reacondicionado" : "nuevo",
    },
    { label: "Precio venta", value: formatMoney(product.priceCop) },
    {
      label: "Precio compra",
      value: product.costCop == null ? "—" : formatMoney(product.costCop),
    },
    {
      label: "Se pide al proveedor",
      value: product.supplierOrderable ? "sí" : "no",
    },
    { label: "Uso", value: product.usageProfile },
    { label: "Certeza", value: product.certainty },
    { label: "Destacado", value: product.variant },
    { label: "Bodega", value: String(product.onHand) },
    { label: "Eleventa", value: String(product.eleventaOnHand) },
    { label: "Reservado", value: String(product.reserved) },
    { label: "Pendiente web", value: String(product.pendingOpen) },
    { label: "Disponible", value: String(product.available) },
    { label: "Creado", value: formatOpsDate(product.createdAt) },
    { label: "Actualizado", value: formatOpsDate(product.productUpdatedAt) },
    { label: "Stock actualizado", value: formatOpsDate(product.updatedAt) },
  ];
  return (
    <details className="rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--gt-bg)]/40">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
        Datos en base
      </summary>
      <dl className="grid gap-x-4 gap-y-2 px-4 pb-4 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="min-w-0">
            <dt className="text-[11px] uppercase tracking-[0.06em] text-[var(--ops-text-tertiary)]">
              {row.label}
            </dt>
            <dd className="ops-mono break-all text-sm text-[var(--ops-text-primary)]">
              {row.value}
            </dd>
          </div>
        ))}
        <div className="min-w-0 sm:col-span-2">
          <dt className="text-[11px] uppercase tracking-[0.06em] text-[var(--ops-text-tertiary)]">
            filter_specs
          </dt>
          <dd>
            <pre className="mt-1 max-h-48 overflow-auto rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--gt-bg)] p-2 text-[11px] leading-relaxed text-[var(--ops-text-secondary)]">
              {specs}
            </pre>
          </dd>
        </div>
      </dl>
    </details>
  );
}

function StatusBanner({ state }: { state: CatalogActionState }) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <p
      role="status"
      className={cn(
        "rounded-[var(--ops-radius-sm)] border px-3 py-2 text-sm",
        state.status === "success"
          ? "border-[var(--ops-success)]/30 bg-[var(--ops-success-subtle)] text-[var(--ops-success)]"
          : "border-[var(--ops-danger)]/30 bg-[var(--ops-danger-subtle)] text-[var(--ops-danger)]"
      )}
    >
      {state.message}
    </p>
  );
}

const fieldClass =
  "flex min-h-[4.5rem] w-full rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--gt-bg)] px-3 py-2 text-sm text-[var(--ops-text-primary)] placeholder:text-[var(--ops-text-tertiary)] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ops-accent-ring)] disabled:opacity-50";

const selectClass =
  "flex h-10 w-full rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--gt-bg)] px-3 py-2 text-sm text-[var(--ops-text-primary)] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ops-accent-ring)] disabled:opacity-50";

const inputOps =
  "h-10 border-[var(--ops-border)] bg-[var(--gt-bg)] text-[var(--ops-text-primary)]";

type FormValues = {
  name: string;
  brand: string;
  category: string;
  sku: string;
  priceCop: string;
  costCop: string;
  supplierOrderable: boolean;
  condition: string;
  image: string;
  usageProfile: string;
  certainty: string;
  variant: string;
  verdict: string;
  certaintyProfile: string;
  specsHighlight: string;
  forWho: string;
  notForWho: string;
  slug: string;
};

function valuesFromProduct(
  product: InventoryHubProduct | null | undefined,
  defaultCategory: string | null
): FormValues {
  return {
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    category: product?.category ?? defaultCategory ?? "",
    sku: product?.sku ?? "",
    priceCop: product ? String(product.priceCop) : "",
    costCop:
      product?.costCop === null || product?.costCop === undefined
        ? ""
        : String(product.costCop),
    supplierOrderable: product?.supplierOrderable !== false,
    condition: product?.condition ?? "new",
    image: product?.image ?? "",
    usageProfile: product?.usageProfile ?? "general",
    certainty: product?.certainty ?? "medio",
    variant: product?.variant ?? "standard",
    verdict: product?.verdict ?? "",
    certaintyProfile: product?.certaintyProfile ?? "",
    specsHighlight: product?.specsHighlight ?? "",
    forWho: product?.forWho ?? "",
    notForWho: product?.notForWho ?? "",
    slug: product?.slug ?? "",
  };
}

export function ProductCreateForm({
  categories,
  product = null,
  defaultCategory = null,
  onSuccess,
}: ProductFormProps) {
  const isEdit = Boolean(product);
  const isDraft = product?.status === "draft";
  const router = useRouter();
  const [values, setValues] = useState<FormValues>(() =>
    valuesFromProduct(product, defaultCategory)
  );
  const [formKey, setFormKey] = useState(0);

  const [state, formAction, pending] = useActionState(
    isEdit ? updateProductAction : createProductAction,
    INITIAL_CATALOG_ACTION_STATE
  );
  const [enrichState, enrichAction, enrichPending] = useActionState(
    enrichProductDraftAction,
    INITIAL_ENRICH_ACTION_STATE
  );
  const [publishState, publishAction, publishPending] = useActionState(
    publishDraftProductAction,
    INITIAL_CATALOG_ACTION_STATE
  );
  const toasted = useRef<string | null>(null);
  const enrichToasted = useRef<string | null>(null);

  useEffect(() => {
    if (state.status === "idle") return;
    const key = `${state.status}:${state.message ?? ""}`;
    if (toasted.current === key) return;
    toasted.current = key;
    if (state.status === "success") {
      persistSaveAck({
        title: isEdit ? "Producto actualizado" : "Producto creado",
        message:
          state.message ??
          (isEdit
            ? "Los cambios quedaron guardados."
            : "El producto quedó guardado."),
      });
      toast.success(
        state.message ?? (isEdit ? "Producto actualizado" : "Producto creado"),
        { duration: 8000 }
      );
      if (!isEdit && state.slug) {
        router.push(`/dashboard/inventory/${state.slug}`);
      } else {
        router.refresh();
      }
      onSuccess?.();
    } else if (state.status === "error" && state.message) {
      toast.error(state.message);
    }
  }, [state, isEdit, onSuccess, router]);

  useEffect(() => {
    if (publishState.status === "idle") return;
    const key = `pub:${publishState.status}:${publishState.message ?? ""}`;
    if (toasted.current === key) return;
    toasted.current = key;
    if (publishState.status === "success") {
      persistSaveAck({
        title: "Producto publicado",
        message: publishState.message ?? "Ya está visible en la tienda.",
      });
      toast.success(publishState.message ?? "Publicado", { duration: 8000 });
      router.refresh();
      onSuccess?.();
    } else if (publishState.status === "error" && publishState.message) {
      toast.error(publishState.message);
    }
  }, [publishState, onSuccess, router]);

  useEffect(() => {
    if (enrichState.status === "idle") return;
    const key = `en:${enrichState.status}:${enrichState.message ?? ""}`;
    if (enrichToasted.current === key) return;
    enrichToasted.current = key;
    if (enrichState.status === "success" && enrichState.draft) {
      const d = enrichState.draft;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- bake IA draft into uncontrolled defaults once per action
      setValues((prev) => ({
        ...prev,
        brand: d.brand || prev.brand,
        usageProfile: d.usageProfile || prev.usageProfile,
        certainty: d.certainty || prev.certainty,
        certaintyProfile: d.certaintyProfile || prev.certaintyProfile,
        verdict: d.verdict || prev.verdict,
        specsHighlight: d.specsHighlight || prev.specsHighlight,
        forWho: d.forWho || prev.forWho,
        notForWho: d.notForWho || prev.notForWho,
        image:
          prev.condition === "refurbished"
            ? prev.image
            : d.imageUrl || prev.image,
      }));
      setFormKey((k) => k + 1);
      toast.success(enrichState.message ?? "Ficha generada");
      if (d.notesForAdmin) toast.message(d.notesForAdmin);
    } else if (enrichState.status === "error" && enrichState.message) {
      toast.error(enrichState.message);
    }
  }, [enrichState]);

  if (categories.length === 0) {
    return (
      <p className="rounded-[var(--ops-radius-md)] border border-dashed border-[var(--ops-border)] px-4 py-8 text-center text-sm text-[var(--ops-text-secondary)]">
        Primero creá una categoría.
      </p>
    );
  }

  const parsedSale = parseCopInput(values.priceCop);
  const parsedCost = parseCopInput(values.costCop);
  const salePrice =
    parsedSale != null && Number.isFinite(parsedSale) ? parsedSale : null;
  const purchaseCost =
    parsedCost != null && Number.isFinite(parsedCost) ? parsedCost : null;
  const hasCost = purchaseCost !== null;
  const marginCop =
    hasCost && salePrice !== null && salePrice > 0
      ? salePrice - purchaseCost
      : null;
  const marginPct =
    marginCop !== null && salePrice !== null && salePrice > 0
      ? Math.round((marginCop / salePrice) * 100)
      : null;

  return (
    <div className="space-y-4">
      <form action={enrichAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="name" value={values.name} />
        <input type="hidden" name="brand" value={values.brand} />
        <input type="hidden" name="category" value={values.category} />
        <input type="hidden" name="condition" value={values.condition} />
        <OpsActionButton
          type="submit"
          variant="soft"
          disabled={enrichPending || values.name.trim().length < 2}
        >
          <Sparkles className="size-3.5" aria-hidden />
          {enrichPending ? "Generando…" : "Generar ficha con IA"}
        </OpsActionButton>
        <p className="text-xs text-[var(--ops-text-tertiary)]">
          Con el nombre completo. Specs: revisá números. Reacondicionado: fotos
          manuales.
        </p>
      </form>

      <form key={formKey} action={formAction} encType="multipart/form-data" className="space-y-5">
        <StatusBanner state={state} />
        {isEdit && product ? (
          <input type="hidden" name="slug" value={product.slug} />
        ) : null}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]">
          <aside className="space-y-2 lg:sticky lg:top-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ops-text-tertiary)]">
              Foto
            </h3>
            <ProductImageField
              layout="hero"
              defaultUrl={values.image}
              disabled={pending}
              requiredHint={values.condition === "refurbished"}
            />
            <p className="text-xs leading-relaxed text-[var(--ops-text-secondary)]">
              {values.condition === "refurbished"
                ? "Reacondicionado: packshot real de esta unidad, no una foto genérica."
                : "Pegá (Ctrl+V), arrastrá o elegí del disco. Se guarda con el producto."}
            </p>
            <ProductGalleryField
              existing={product?.gallery}
              disabled={pending}
            />
          </aside>

          <div className="space-y-5">
        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ops-text-tertiary)]">
            Producto
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="font-medium">Nombre completo</span>
              <Input
                name="name"
                required
                disabled={pending}
                defaultValue={values.name}
                onChange={(e) =>
                  setValues((v) => ({ ...v, name: e.target.value }))
                }
                placeholder="Lenovo IdeaPad Slim 3 15IAN8"
                className={inputOps}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Marca</span>
              <Input
                name="brand"
                required
                disabled={pending}
                defaultValue={values.brand}
                onChange={(e) =>
                  setValues((v) => ({ ...v, brand: e.target.value }))
                }
                placeholder="Lenovo"
                className={inputOps}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Categoría</span>
              <select
                name="category"
                required
                disabled={pending}
                className={selectClass}
                defaultValue={values.category}
                onChange={(e) =>
                  setValues((v) => ({ ...v, category: e.target.value }))
                }
              >
                <option value="" disabled>
                  Elegí…
                </option>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">SKU</span>
              <Input
                name="sku"
                disabled={pending}
                defaultValue={values.sku}
                placeholder="Código Eleventa"
                autoCapitalize="none"
                className={inputOps}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Precio de compra (COP)</span>
              <Input
                name="costCop"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                disabled={pending}
                defaultValue={values.costCop}
                placeholder="198500"
                className={inputOps}
                onChange={(e) =>
                  setValues((v) => ({ ...v, costCop: e.target.value }))
                }
              />
              <span className="text-[11px] text-[var(--ops-text-tertiary)]">
                {purchaseCost == null
                  ? "Opcional. COP exacto, ej. 198500."
                  : formatMoney(purchaseCost)}
              </span>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Precio de venta (COP)</span>
              <Input
                name="priceCop"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                required
                disabled={pending}
                defaultValue={values.priceCop}
                placeholder="274230"
                className={inputOps}
                onChange={(e) =>
                  setValues((v) => ({ ...v, priceCop: e.target.value }))
                }
              />
              <span className="text-[11px] text-[var(--ops-text-tertiary)]">
                {salePrice == null
                  ? "COP exacto, sin redondear a miles. Ej. 274230."
                  : formatMoney(salePrice)}
              </span>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Condición</span>
              <select
                name="condition"
                required
                disabled={pending}
                className={selectClass}
                defaultValue={values.condition}
                onChange={(e) =>
                  setValues((v) => ({ ...v, condition: e.target.value }))
                }
              >
                {PRODUCT_CONDITIONS.map((value) => (
                  <option key={value} value={value}>
                    {CONDITION_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                name="supplierOrderable"
                value="true"
                disabled={pending}
                defaultChecked={values.supplierOrderable}
                className="size-4 rounded border-[var(--ops-border)]"
              />
              <span>Se pide al proveedor si no hay stock</span>
            </label>
            {marginCop !== null ? (
              <p className="text-xs text-[var(--ops-text-secondary)] sm:col-span-2">
                Margen:{" "}
                <span className="ops-mono font-medium text-[var(--ops-text-primary)]">
                  {formatMoney(marginCop)}
                  {marginPct !== null ? ` · ${marginPct}% sobre venta` : ""}
                </span>
              </p>
            ) : null}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ops-text-tertiary)]">
            Cómo lo mostramos
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Uso</span>
              <select
                name="usageProfile"
                required
                disabled={pending}
                className={selectClass}
                defaultValue={values.usageProfile}
              >
                {PRODUCT_USAGE_PROFILES.map((value) => (
                  <option key={value} value={value}>
                    {USAGE_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Certeza</span>
              <select
                name="certainty"
                required
                disabled={pending}
                className={selectClass}
                defaultValue={values.certainty}
              >
                {PRODUCT_CERTAINTY.map((value) => (
                  <option key={value} value={value}>
                    {CERTAINTY_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Destacado</span>
              <select
                name="variant"
                required
                disabled={pending}
                className={selectClass}
                defaultValue={values.variant}
              >
                {PRODUCT_VARIANTS.map((value) => (
                  <option key={value} value={value}>
                    {VARIANT_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <details
          className="rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--gt-bg)]/40 open:pb-4"
          open
        >
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
            Texto de la ficha
          </summary>
          <div className="grid gap-3 px-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="font-medium">Veredicto</span>
              <textarea
                name="verdict"
                rows={3}
                disabled={pending}
                className={fieldClass}
                defaultValue={values.verdict}
                placeholder="Para qué sirve y para qué no."
              />
            </label>
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="font-medium">Por qué esa certeza</span>
              <textarea
                name="certaintyProfile"
                rows={2}
                disabled={pending}
                className={fieldClass}
                defaultValue={values.certaintyProfile}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="font-medium">Specs clave</span>
              <Input
                name="specsHighlight"
                disabled={pending}
                defaultValue={values.specsHighlight}
                placeholder="RAM: 16 GB, SSD: 512 GB, CPU: Ryzen 5"
                className={inputOps}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Sirve para</span>
              <Input
                name="forWho"
                disabled={pending}
                defaultValue={values.forWho}
                placeholder="Estudio, oficina"
                className={inputOps}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">No sirve para</span>
              <Input
                name="notForWho"
                disabled={pending}
                defaultValue={values.notForWho}
                placeholder="Edición 4K"
                className={inputOps}
              />
            </label>
            {!isEdit ? (
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                <span className="font-medium">
                  URL{" "}
                  <span className="font-normal text-[var(--ops-text-tertiary)]">
                    (opcional)
                  </span>
                </span>
                <Input
                  name="slug"
                  disabled={pending}
                  placeholder="lenovo-ideapad-slim-3"
                  autoCapitalize="none"
                  className={inputOps}
                />
              </label>
            ) : null}
          </div>
        </details>

        {isEdit && product ? <ProductDbFacts product={product} /> : null}

        <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap gap-2 border-t border-[var(--ops-border)] bg-[var(--gt-surface)] px-1 py-3">
          <OpsActionButton
            type="submit"
            variant="primary"
            size="md"
            disabled={pending}
          >
            {pending
              ? isEdit
                ? "Guardando…"
                : "Publicando…"
              : isEdit
                ? "Guardar cambios"
                : "Crear producto"}
          </OpsActionButton>
        </div>
          </div>
        </div>
      </form>

      {isDraft && product ? (
        <form action={publishAction} className="border-t border-[var(--ops-border)] pt-4">
          <StatusBanner state={publishState} />
          <input type="hidden" name="slug" value={product.slug} />
          <OpsActionButton
            type="submit"
            variant="soft"
            size="md"
            disabled={publishPending}
          >
            {publishPending ? "Publicando…" : "Publicar en la tienda"}
          </OpsActionButton>
          <p className="mt-2 text-xs text-[var(--ops-text-tertiary)]">
            Guardá cambios primero. Reacondicionado exige foto real (no
            placeholder).
          </p>
        </form>
      ) : null}
    </div>
  );
}
