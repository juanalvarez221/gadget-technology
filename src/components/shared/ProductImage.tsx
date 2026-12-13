"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import type { Product } from "@/types/product";
import {
  getProductImageAt,
  getProductImageCandidates,
} from "@/lib/productImages";
import { cn } from "@/lib/cn";

interface ProductImageProps {
  product: Pick<Product, "name" | "image" | "gallery">;
  /** Índice de galería; 0 = imagen principal */
  index?: number;
  fill?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
}

export function ProductImage({
  product,
  index = 0,
  fill = true,
  width,
  height,
  sizes = "(max-width: 640px) 90vw, (max-width: 1024px) 40vw, 320px",
  priority = false,
  className,
  imgClassName,
}: ProductImageProps) {
  const preferred = useMemo(() => getProductImageAt(product, index), [product, index]);
  const candidates = useMemo(() => getProductImageCandidates(product), [product]);

  const [src, setSrc] = useState(preferred);
  const failedRef = useRef<Set<string>>(new Set());
  const [exhausted, setExhausted] = useState(false);

  useEffect(() => {
    failedRef.current = new Set();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset fallback chain when preferred src changes
    setExhausted(false);
    setSrc(preferred);
  }, [preferred]);

  const handleError = () => {
    failedRef.current.add(src);
    const next = candidates.find((url) => !failedRef.current.has(url));
    if (next) {
      setSrc(next);
      return;
    }
    setExhausted(true);
  };

  const imageClass = cn(
    "object-contain object-center p-3 sm:p-4 transition-transform duration-300",
    imgClassName
  );

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-white",
        fill && "isolate min-h-[1px] min-w-[1px]",
        className
      )}
    >
      {exhausted ? (
        <div
          className="absolute inset-0 flex items-center justify-center bg-gt-surface px-4 text-center font-mono text-xs text-gt-text-muted"
          role="img"
          aria-label={product.name}
        >
          Foto no encontrada
        </div>
      ) : fill ? (
        <Image
          key={src}
          src={src}
          alt={product.name}
          fill
          sizes={sizes}
          quality={75}
          priority={priority}
          loading={priority ? "eager" : "lazy"}
          unoptimized={/^https?:\/\//i.test(src)}
          onError={handleError}
          className={imageClass}
        />
      ) : (
        <Image
          key={src}
          src={src}
          alt={product.name}
          width={width ?? 640}
          height={height ?? 640}
          sizes={sizes}
          quality={75}
          priority={priority}
          loading={priority ? "eager" : "lazy"}
          unoptimized={/^https?:\/\//i.test(src)}
          onError={handleError}
          className={cn("h-auto w-full object-contain object-center", imgClassName)}
        />
      )}
    </div>
  );
}
