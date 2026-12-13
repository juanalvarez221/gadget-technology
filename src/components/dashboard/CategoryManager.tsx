"use client";

import { createElement, useActionState, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORY_ICON_OPTIONS } from "@/lib/categoryIcons";
import type { CategoryAdminRow } from "@/lib/dashboard/queries.server";
import {
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
} from "@/modules/admin/catalog/catalogActions.server";
import {
  INITIAL_CATALOG_ACTION_STATE,
  type CatalogActionState,
} from "@/modules/admin/catalog/catalogActionState";

interface CategoryManagerProps {
  categories: readonly CategoryAdminRow[];
  canWrite: boolean;
}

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

function IconPicker({
  name,
  defaultValue,
  disabled,
}: {
  name: string;
  defaultValue?: string | null;
  disabled?: boolean;
}) {
  const initial =
    CATEGORY_ICON_OPTIONS.find((o) => o.id === defaultValue)?.id ??
    CATEGORY_ICON_OPTIONS[0]!.id;
  const [selected, setSelected] = useState(initial);

  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="text-sm font-medium">Ícono</legend>
      <input type="hidden" name={name} value={selected} />
      <div className="flex flex-wrap gap-2">
        {CATEGORY_ICON_OPTIONS.map(({ id, label, Icon }) => {
          const active = selected === id;
          return (
            <button
              key={id}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={active}
              onClick={() => setSelected(id)}
              className={cn(
                "inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors",
                active
                  ? "border-gadget bg-gadget/12 text-gadget"
                  : "border-border text-muted hover:border-border-accent hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function CategoryFields({
  pending,
  category,
}: {
  pending: boolean;
  category?: CategoryAdminRow;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {category ? <input type="hidden" name="slug" value={category.slug} /> : null}

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Nombre</span>
        <Input
          name="name"
          required
          disabled={pending}
          defaultValue={category?.name}
          placeholder="Portátiles"
        />
      </label>

      {!category ? (
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">
            URL <span className="font-normal text-muted">(opcional)</span>
          </span>
          <Input
            name="slug"
            disabled={pending}
            placeholder="portatiles"
            autoCapitalize="none"
          />
        </label>
      ) : (
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Orden</span>
          <Input
            name="sortOrder"
            type="number"
            min={0}
            step={1}
            disabled={pending}
            defaultValue={category.sortOrder}
          />
        </label>
      )}

      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className="font-medium">Descripción</span>
        <textarea
          name="description"
          rows={2}
          disabled={pending}
          defaultValue={category?.description ?? ""}
          className={fieldClass}
          placeholder="Qué encuentra el cliente en esta sección."
        />
      </label>

      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className="font-medium">Frase corta</span>
        <textarea
          name="insight"
          rows={2}
          disabled={pending}
          defaultValue={category?.insight ?? ""}
          className={fieldClass}
          placeholder="Una línea que oriente la compra."
        />
      </label>

      <div className="sm:col-span-2">
        <IconPicker
          name="icon"
          defaultValue={category?.icon}
          disabled={pending}
        />
      </div>

      {!category ? (
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Orden</span>
          <Input
            name="sortOrder"
            type="number"
            min={0}
            step={1}
            disabled={pending}
            placeholder="0"
          />
        </label>
      ) : null}

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Portada</span>
        <Input
          name="coverImage"
          disabled={pending}
          defaultValue={category?.coverImage ?? ""}
          placeholder="/categories/portatiles-black.png"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">
          Portada hover <span className="font-normal text-muted">(opcional)</span>
        </span>
        <Input
          name="coverImageHover"
          disabled={pending}
          defaultValue={category?.coverImageHover ?? ""}
          placeholder="/categories/portatiles-yellow.png"
        />
      </label>
    </div>
  );
}

export function CategoryManager({ categories, canWrite }: CategoryManagerProps) {
  const [createState, createAction, createPending] = useActionState(
    createCategoryAction,
    INITIAL_CATALOG_ACTION_STATE
  );
  const [editState, editAction, editPending] = useActionState(
    updateCategoryAction,
    INITIAL_CATALOG_ACTION_STATE
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteCategoryAction,
    INITIAL_CATALOG_ACTION_STATE
  );
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-5">
      <StatusBanner state={createState} />
      <StatusBanner state={editState} />
      <StatusBanner state={deleteState} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Ordenan el mosaico y los filtros de la tienda.
        </p>
        {canWrite && (
          <Button
            type="button"
            size="sm"
            variant={showCreate ? "outline" : "default"}
            onClick={() => setShowCreate((v) => !v)}
          >
            {showCreate ? "Cerrar" : "Nueva categoría"}
          </Button>
        )}
      </div>

      {canWrite && showCreate && (
        <form
          action={createAction}
          className="space-y-4 rounded-xl border border-border bg-background/50 p-4"
        >
          <CategoryFields pending={createPending} />
          <Button type="submit" size="sm" disabled={createPending}>
            {createPending ? "Guardando…" : "Guardar categoría"}
          </Button>
        </form>
      )}

      {categories.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
          Todavía no hay categorías.
        </p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
          {categories.map((category) => {
            const isExpanded = expandedSlug === category.slug;
            const iconOpt = CATEGORY_ICON_OPTIONS.find((o) => o.id === category.icon);
            return (
              <li key={category.slug} className="bg-background/30">
                <div className="flex items-center gap-3 px-4 py-3">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-border bg-surface">
                    {category.coverImage ? (
                      <Image
                        src={category.coverImage}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="48px"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-muted">
                        {iconOpt
                          ? createElement(iconOpt.Icon, {
                              className: "h-5 w-5",
                              strokeWidth: 1.75,
                            })
                          : null}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{category.name}</p>
                    <p className="text-xs text-muted">
                      {category.productCount}{" "}
                      {category.productCount === 1 ? "producto" : "productos"}
                    </p>
                  </div>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSlug(isExpanded ? null : category.slug)
                      }
                      className="shrink-0 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted/30"
                    >
                      {isExpanded ? "Cerrar" : "Editar"}
                    </button>
                  )}
                </div>
                {canWrite && isExpanded && (
                  <div className="space-y-4 border-t border-border px-4 py-4">
                    <form action={editAction} className="space-y-4">
                      <CategoryFields pending={editPending} category={category} />
                      <Button type="submit" size="sm" disabled={editPending}>
                        {editPending ? "Guardando…" : "Guardar"}
                      </Button>
                    </form>
                    {category.productCount === 0 ? (
                      <form
                        action={deleteAction}
                        onSubmit={(e) => {
                          if (
                            !window.confirm(
                              `¿Eliminar la categoría «${category.name}»?`
                            )
                          ) {
                            e.preventDefault();
                          }
                        }}
                      >
                        <input type="hidden" name="slug" value={category.slug} />
                        <Button
                          type="submit"
                          size="sm"
                          variant="outline"
                          disabled={deletePending}
                          className="border-destructive/40 text-destructive hover:bg-destructive/10"
                        >
                          {deletePending ? "Eliminando…" : "Eliminar categoría"}
                        </Button>
                      </form>
                    ) : (
                      <p className="text-xs text-muted">
                        Para eliminarla, mové o archivá sus{" "}
                        {category.productCount} productos activos.
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
