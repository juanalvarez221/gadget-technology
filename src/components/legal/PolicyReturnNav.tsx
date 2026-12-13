"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  clearLegalReturn,
  labelForLegalReturn,
  queueLegalScrollRestore,
  readLegalReturn,
  type LegalReturnState,
} from "@/lib/legalReturn";

type ReturnMode =
  | { kind: "saved"; state: LegalReturnState; label: string }
  | { kind: "history"; label: string }
  | { kind: "home"; label: string };

function resolveReturnMode(): ReturnMode {
  const saved = readLegalReturn();
  if (saved) {
    return {
      kind: "saved",
      state: saved,
      label: labelForLegalReturn(saved.path),
    };
  }

  if (typeof window !== "undefined") {
    const referrer = document.referrer;
    try {
      if (referrer) {
        const url = new URL(referrer);
        if (
          url.origin === window.location.origin &&
          !url.pathname.startsWith("/legal") &&
          window.history.length > 1
        ) {
          return { kind: "history", label: "Volver" };
        }
      }
    } catch {
      // ignore bad referrer
    }
  }

  return { kind: "home", label: "Volver a la tienda" };
}

export function PolicyReturnNav() {
  const router = useRouter();
  const [mode, setMode] = useState<ReturnMode>({
    kind: "home",
    label: "Volver a la tienda",
  });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate return target from session/referrer
    setMode(resolveReturnMode());
  }, []);

  const goBack = useCallback(() => {
    if (mode.kind === "saved") {
      queueLegalScrollRestore(mode.state.path, mode.state.scrollY);
      clearLegalReturn();
      router.push(mode.state.path);
      return;
    }
    if (mode.kind === "history") {
      router.back();
      return;
    }
    router.push("/");
  }, [mode, router]);

  return (
    <div className="sticky top-[calc(4.75rem+env(safe-area-inset-top,0px))] z-20 -mx-1 mb-5 bg-gradient-to-b from-gt-bg via-gt-bg to-gt-bg/80 px-1 pb-3 pt-1 backdrop-blur-sm">
      <button
        type="button"
        onClick={goBack}
        className="group inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-gt-border bg-gt-surface/90 px-3.5 py-2 text-sm font-medium text-gt-text-secondary shadow-sm transition-[color,border-color,background-color] duration-200 touch-manipulation hover:border-gt-yellow/40 hover:bg-gt-surface-elevated hover:text-foreground"
      >
        <ArrowLeft
          className="h-4 w-4 shrink-0 text-gt-yellow transition-transform duration-200 group-hover:-translate-x-0.5"
          aria-hidden
        />
        {mode.label}
      </button>
    </div>
  );
}
