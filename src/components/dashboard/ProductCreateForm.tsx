"use client";

import { useActionState } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CategoryAdminRow } from "@/lib/dashboard/queries.server";
import {
  createProductAction,
  INITIAL_CATALOG_ACTION_STATE,
  type CatalogActionState,
} from "@/modules/admin/catalog/catalogActions.server";
import {
  PRODUCT_CERTAINTY,
  PRODUCT_CONDITIONS,
  PRODUCT_USAGE_PROFILES,
  PRODUCT_VARIANTS,
} from "@/modules/admin/catalog/catalogSchemas";

interface ProductCreateFormProps {
  categories: readonly Pick<CategoryAdminRow, "slug" | "name">[];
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

function StatusBanner({ state }: { state: CatalogActionState }) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <p
      role="status"
      className={cn(
        "rounded-lg border px-3 py-2 text-sm",
        state.status === "success"
          ? "border-border bg-muted/40 text-foreground"
          : "border-destructive/40 bg-destructive/10 text-destructive"
      )}
    >
      {state.message}
    </p>
  );
}

const fieldClass =
  "flex min-h-[4.5rem] w-full rounded-lg border border-border bg-surface/50 px-3 py-2 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gadget/35 disabled:opacity-50";

const selectClass =
  "flex h-10 w-full rounded-lg border border-border bg-surface/50 px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gadget/35 disabled:opacity-50";

export function ProductCreateForm({ categories }: ProductCreateFormProps) {
  const [state, formAction, pending] = useActionState(
    createProductAction,
    INITIAL_CATALOG_ACTION_STATE
  );

  if (categories.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
        Primero creá una categoría.
      </p>
    );
  }

  return (
    <form action={formAction} className="mx-auto max-w-3xl space-y-6">
      <StatusBanner state={state} />

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Producto</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium">Nombre</span>
            <Input
              name="name"
              required
              disabled={pending}
              placeholder="Lenovo IdeaPad Slim 3"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Marca</span>
            <Input name="brand" required disabled={pending} placeholder="Lenovo" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Categoría</span>
            <select
              name="category"
              required
              disabled={pending}
              className={selectClass}
              defaultValue=""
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
            <span className="font-medium">Precio (COP)</span>
            <Input
              name="priceCop"
              type="number"
              min={0}
              step={1000}
              required
              disabled={pending}
              placeholder="1899000"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Estado</span>
            <select
              name="condition"
              required
              disabled={pending}
              className={selectClass}
              defaultValue="new"
            >
              {PRODUCT_CONDITIONS.map((value) => (
                <option key={value} value={value}>
                  {CONDITION_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium">Imagen</span>
            <Input
              name="image"
              required
              disabled={pending}
              placeholder="/products/lenovo-ideapad-slim-3.jpg"
            />
          </label>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Cómo lo mostramos</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Uso</span>
            <select
              name="usageProfile"
              required
              disabled={pending}
              className={selectClass}
              defaultValue="general"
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
              defaultValue="medio"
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
              defaultValue="standard"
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

      <details className="rounded-xl border border-border bg-background/40 open:pb-4">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
          Texto de la ficha
        </summary>
        <div className="grid gap-3 px-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium">Veredicto</span>
            <textarea
              name="verdict"
              rows={2}
              disabled={pending}
              className={fieldClass}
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
            />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium">Specs clave</span>
            <Input
              name="specsHighlight"
              disabled={pending}
              placeholder="16 GB RAM, SSD 512 GB, Ryzen 5"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Sirve para</span>
            <Input name="forWho" disabled={pending} placeholder="Estudio, oficina" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">No sirve para</span>
            <Input
              name="notForWho"
              disabled={pending}
              placeholder="Edición 4K"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium">
              URL <span className="font-normal text-muted">(opcional)</span>
            </span>
            <Input
              name="slug"
              disabled={pending}
              placeholder="lenovo-ideapad-slim-3"
              autoCapitalize="none"
            />
          </label>
        </div>
      </details>

      <Button type="submit" disabled={pending}>
        {pending ? "Publicando…" : "Publicar producto"}
      </Button>
    </form>
  );
}
