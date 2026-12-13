"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { consumeLegalScrollRestore, isLegalPath } from "@/lib/legalReturn";

/**
 * After leaving a policy via PolicyReturnNav, restores the exact scroll
 * position the shopper had before opening it.
 */
export function LegalScrollRestore() {
  const pathname = usePathname();

  useEffect(() => {
    if (isLegalPath(pathname)) return;
    const path = `${pathname}${window.location.search}`;
    const scrollY = consumeLegalScrollRestore(path);
    if (scrollY === null) return;

    const apply = () => {
      window.scrollTo({ top: scrollY, left: 0, behavior: "auto" });
    };

    apply();
    // Layout/images can shift height after first paint.
    const t1 = window.setTimeout(apply, 50);
    const t2 = window.setTimeout(apply, 200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [pathname]);

  return null;
}
