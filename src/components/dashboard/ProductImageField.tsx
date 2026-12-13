"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ClipboardPaste, ImagePlus } from "lucide-react";
import { cn } from "@/lib/cn";
import { isMissingProductPhoto } from "@/lib/productImages";
import {
  PRODUCT_UPLOAD_CLIENT_MAX_BYTES,
  PRODUCT_UPLOAD_MAX_BYTES,
} from "@/lib/productImageUpload";
import {
  compressProductPhoto,
  fileToDataUrl,
  ProductPhotoTooLargeError,
} from "@/lib/compressProductPhoto";

interface ProductImageFieldProps {
  name?: string;
  fileName?: string;
  defaultUrl?: string;
  disabled?: boolean;
  requiredHint?: boolean;
  layout?: "inline" | "hero";
}

const ACCEPT =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";

function isImageFile(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  return /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
}

function fileFromClipboard(
  event: ClipboardEvent | React.ClipboardEvent
): File | null {
  const items = event.clipboardData?.items;
  if (!items) return null;
  for (const item of Array.from(items)) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      return item.getAsFile();
    }
  }
  const files = event.clipboardData?.files;
  if (files && files[0] && isImageFile(files[0])) return files[0];
  return null;
}

function assignFileToInput(input: HTMLInputElement, file: File): boolean {
  try {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    return Boolean(input.files && input.files.length > 0);
  } catch {
    return false;
  }
}

export function ProductImageField({
  name = "image",
  fileName = "imageFile",
  defaultUrl = "",
  disabled = false,
  requiredHint = false,
  layout = "inline",
}: ProductImageFieldProps) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [url] = useState(defaultUrl);
  const [preview, setPreview] = useState<string | null>(
    defaultUrl.trim() ? defaultUrl : null
  );
  const [fileLabel, setFileLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [b64Fallback, setB64Fallback] = useState("");
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  const applyFile = useCallback(
    async (file: File | null, fromNativeInput = false) => {
      if (!file || disabled) return;
      if (!isImageFile(file)) {
        setError("Solo JPG, PNG, WebP o HEIC.");
        return;
      }
      if (file.size > PRODUCT_UPLOAD_CLIENT_MAX_BYTES) {
        setError(
          `La foto pesa de más (máx ${Math.floor(PRODUCT_UPLOAD_CLIENT_MAX_BYTES / (1024 * 1024))} MB).`
        );
        return;
      }

      setBusy(true);
      try {
        const compressed = await compressProductPhoto(file);
        const input = fileRef.current;
        let assigned = fromNativeInput && Boolean(input?.files?.length);
        if (input) {
          assigned = assignFileToInput(input, compressed) || assigned;
        }
        if (!assigned) {
          setB64Fallback(await fileToDataUrl(compressed));
        } else {
          setB64Fallback("");
        }

        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
        const objectUrl = URL.createObjectURL(compressed);
        objectUrlRef.current = objectUrl;
        setPreview(objectUrl);
        setFileLabel(compressed.name || "imagen pegada");
        setError(null);
      } catch (caught) {
        const message =
          caught instanceof ProductPhotoTooLargeError
            ? caught.message
            : caught instanceof Error
              ? caught.message
              : "No se pudo leer esta foto.";
        setError(message);
        if (fileRef.current) fileRef.current.value = "";
        setB64Fallback("");
      } finally {
        setBusy(false);
      }
    },
    [disabled]
  );

  const clearPendingFile = useCallback(() => {
    if (disabled) return;
    const input = fileRef.current;
    if (input) input.value = "";
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setFileLabel(null);
    setError(null);
    setB64Fallback("");
    setPreview(url.trim() ? url : null);
  }, [disabled, url]);

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      if (disabled) return;
      const file = fileFromClipboard(event);
      if (!file) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "input:not([type='file']), textarea, [contenteditable='true']"
        )
      ) {
        return;
      }
      event.preventDefault();
      void applyFile(file);
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [applyFile, disabled]);

  const pending = Boolean(fileLabel);
  const missing = !pending && isMissingProductPhoto(url);
  const maxMb = Math.floor(PRODUCT_UPLOAD_MAX_BYTES / (1024 * 1024));

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={url} />
      <input type="hidden" name="imageFileB64" value={b64Fallback} />

      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void applyFile(e.dataTransfer.files[0] ?? null);
        }}
        className={cn(
          "group relative flex w-full cursor-pointer overflow-hidden rounded-[var(--ops-radius-md)] border border-dashed text-left transition-colors",
          layout === "hero" ? "flex-col" : "flex-row",
          "border-[var(--ops-border)] bg-[var(--gt-bg)] hover:border-[var(--ops-accent)]/45",
          "focus-within:outline focus-within:outline-2 focus-within:outline-[var(--ops-accent-ring)]",
          dragOver && "border-[var(--ops-accent)] bg-[var(--ops-accent-subtle)]",
          missing && "border-[var(--ops-warning)]/45",
          pending && "border-[var(--ops-accent)]/40",
          (disabled || busy) && "opacity-50"
        )}
      >
        <input
          ref={fileRef}
          id={inputId}
          type="file"
          name={fileName}
          accept={ACCEPT}
          disabled={disabled || busy}
          className="sr-only"
          onChange={(e) => {
            void applyFile(e.target.files?.[0] ?? null, true);
          }}
        />
        <div
          className={cn(
            "relative shrink-0 bg-[#111114]",
            layout === "hero" ? "aspect-[4/3] w-full" : "aspect-[4/3] w-[9.5rem]"
          )}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- blob + admin URLs
            <img
              src={preview}
              alt=""
              className="size-full object-contain p-2"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-[var(--ops-text-tertiary)]">
              <ImagePlus className="size-7" aria-hidden />
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-3.5 py-3">
          <p className="text-sm font-medium text-[var(--ops-text-primary)]">
            {busy
              ? "Preparando foto…"
              : pending
                ? "Foto lista para guardar"
                : missing
                  ? "Todavía no hay packshot"
                  : "Packshot actual"}
          </p>
          <p className="text-xs leading-relaxed text-[var(--ops-text-secondary)]">
            Pegá una imagen (Ctrl+V), arrastrala o elegila del disco. JPG, PNG,
            WebP o HEIC · se comprime sola · máx {maxMb} MB ya procesada.
          </p>
          {fileLabel ? (
            <p className="ops-mono truncate text-[11px] text-[var(--ops-accent)]">
              {fileLabel}
            </p>
          ) : null}
          <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--ops-text-tertiary)]">
            <ClipboardPaste className="size-3" aria-hidden />
            {requiredHint
              ? "Obligatoria en reacondicionados."
              : "Se guarda al publicar."}
          </p>
        </div>
      </label>

      {pending ? (
        <button
          type="button"
          disabled={disabled}
          onClick={clearPendingFile}
          className="text-[11px] font-medium text-[var(--ops-text-secondary)] underline-offset-2 hover:text-[var(--ops-text-primary)] hover:underline"
        >
          Quitar esta foto y dejar la anterior
        </button>
      ) : null}

      {error ? (
        <p className="text-xs text-[var(--ops-danger)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
