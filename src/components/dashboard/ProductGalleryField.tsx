"use client";

import { ImagePlus } from "lucide-react";
import {
  PRODUCT_GALLERY_MAX_NEW,
  PRODUCT_GALLERY_MAX_TOTAL,
  PRODUCT_UPLOAD_MAX_BYTES,
} from "@/lib/productImageUpload";
import { compressProductPhoto } from "@/lib/compressProductPhoto";

interface ProductGalleryFieldProps {
  existing?: readonly string[];
  disabled?: boolean;
}

const ACCEPT =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";

async function compressIntoInput(input: HTMLInputElement) {
  const files = Array.from(input.files ?? []);
  if (files.length === 0) return;
  const compressed: File[] = [];
  for (const file of files) {
    compressed.push(await compressProductPhoto(file));
  }
  const transfer = new DataTransfer();
  for (const file of compressed) transfer.items.add(file);
  input.files = transfer.files;
}

export function ProductGalleryField({
  existing = [],
  disabled = false,
}: ProductGalleryFieldProps) {
  const maxMb = Math.floor(PRODUCT_UPLOAD_MAX_BYTES / (1024 * 1024));

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ops-text-tertiary)]">
        Más fotos
      </h3>
      {existing.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2">
          {existing.map((url) => (
            <li
              key={url}
              className="overflow-hidden rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[#111114]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- admin URLs may be relative */}
              <img src={url} alt="" className="aspect-[4/3] w-full object-contain p-1.5" />
              <label className="flex items-center gap-1.5 px-2 py-1.5 text-[11px] text-[var(--ops-text-secondary)]">
                <input
                  type="checkbox"
                  name="removeGallery"
                  value={url}
                  disabled={disabled}
                  className="accent-[var(--ops-danger)]"
                />
                Quitar al guardar
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-[var(--ops-text-tertiary)]">
          Todavía no hay ángulos extra. El packshot de arriba es la foto principal.
        </p>
      )}
      <label className="flex cursor-pointer flex-col items-center gap-1 rounded-[var(--ops-radius-md)] border border-dashed border-[var(--ops-border)] px-3 py-3 text-center hover:border-[var(--ops-accent)]/45">
        <ImagePlus className="size-4 text-[var(--ops-text-tertiary)]" aria-hidden />
        <span className="text-xs font-medium">Agregar ángulos</span>
        <span className="text-[11px] text-[var(--ops-text-tertiary)]">
          Hasta {PRODUCT_GALLERY_MAX_NEW} por vez · máx {PRODUCT_GALLERY_MAX_TOTAL} en
          total · JPG/PNG/WebP/HEIC · {maxMb} MB c/u ya procesada
        </span>
        <input
          type="file"
          name="galleryFiles"
          accept={ACCEPT}
          multiple
          disabled={disabled}
          className="sr-only"
          onChange={(event) => {
            const input = event.currentTarget;
            void compressIntoInput(input).catch(() => {
              input.value = "";
            });
          }}
        />
      </label>
    </div>
  );
}
