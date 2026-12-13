"use client";

import { useRef } from "react";
import { useSyncExternalStore } from "react";
import { Cookie } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { LegalLink } from "@/components/legal/LegalLink";
import { LEGAL_ROUTES } from "@/lib/legalRoutes";
import {
  hasDecidedCookieConsent,
  isCookieBannerForced,
  subscribeCookieConsent,
  writeCookieConsent,
} from "@/lib/consent/cookieConsent";

gsap.registerPlugin(useGSAP);

function snapshotBannerOpen(): boolean {
  return isCookieBannerForced() || !hasDecidedCookieConsent();
}

const serverClosed = () => false;

/**
 * Aviso de cookies y analítica. No bloquea la navegación.
 * Las cookies esenciales ya corren; la medición de uso espera autorización.
 */
export function CookieConsentBanner() {
  const open = useSyncExternalStore(
    subscribeCookieConsent,
    snapshotBannerOpen,
    serverClosed
  );
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const card = rootRef.current?.querySelector<HTMLElement>("[data-cookie-card]");
      if (!open || !card) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(card, { clearProps: "transform", opacity: 1 });
      });
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          card,
          { opacity: 0, y: 28, scale: 0.97 },
          { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: "power3.out" }
        );
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [open] }
  );

  if (!open) return null;

  const accept = () => {
    writeCookieConsent(true);
  };

  const essentialOnly = () => {
    writeCookieConsent(false);
  };

  return (
    <div
      ref={rootRef}
      data-testid="cookie-consent-banner"
      role="region"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-copy"
      className="pointer-events-none fixed inset-x-0 z-50 px-4 pb-[calc(6.75rem+env(safe-area-inset-bottom,0px))] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-[26rem] sm:px-0 sm:pb-0"
    >
      <div
        data-cookie-card
        className="pointer-events-auto rounded-2xl border border-gt-border-accent bg-gt-bg/95 p-4 shadow-[0_16px_48px_rgba(0,0,0,0.45)] backdrop-blur-md sm:p-5"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gt-yellow/25 bg-gt-yellow/10 text-gt-yellow">
            <Cookie className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2
              id="cookie-consent-title"
              className="text-sm font-semibold tracking-tight text-foreground"
            >
              Cookies y privacidad
            </h2>
            <p
              id="cookie-consent-copy"
              className="mt-1.5 text-xs leading-relaxed text-gt-text-secondary"
            >
              Usamos cookies necesarias para el carrito, la sesión y el chat con el
              Inspector. Si nos autorizás, medimos páginas vistas y el tiempo en
              cada ficha para mejorar el catálogo. Sin nombres ni datos de pago.
            </p>
            <p className="mt-2">
              <LegalLink
                href={`${LEGAL_ROUTES.datos}#cookies`}
                className="text-xs font-medium text-gt-yellow underline-offset-2 hover:underline"
              >
                Política de tratamiento de datos
              </LegalLink>
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            onClick={accept}
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-gt-yellow px-4 text-sm font-bold text-gt-bg transition-[transform,background-color] duration-200 hover:bg-gt-yellow-hover active:scale-[0.98]"
          >
            Aceptar analítica
          </button>
          <button
            type="button"
            onClick={essentialOnly}
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-gt-border px-4 text-sm font-medium text-gt-text-secondary transition-colors duration-200 hover:border-gt-yellow/50 hover:text-foreground"
          >
            Solo necesarias
          </button>
        </div>
      </div>
    </div>
  );
}
