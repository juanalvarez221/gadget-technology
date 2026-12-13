"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { GadgetLogo } from "@/components/shared/GadgetLogo";
import { SITE_NAME } from "@/lib/constants";
import { FOOTER_LEGAL_LINKS } from "@/lib/legalRoutes";
import { openCookiePreferences } from "@/lib/consent/cookieConsent";
import { cn } from "@/lib/cn";

export function Footer() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-10 border-t border-gt-border bg-gt-bg">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gt-yellow/20 to-transparent"
        aria-hidden
      />

      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
            <Link
              href="/"
              className="inline-flex shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gt-yellow"
            >
              <GadgetLogo size="md" />
            </Link>
            <p className="type-kicker text-gt-text-muted">
              {SITE_NAME} © {year}
            </p>
          </div>

          <div className={cn("flex flex-col gap-5", isHome ? "sm:items-end" : "sm:items-end lg:ml-auto")}>
            {isHome && (
              <Link
                href="/catalog"
                className={cn(
                  "group inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gt-yellow px-6 text-sm font-bold text-gt-bg",
                  "transition-[transform,background-color,box-shadow] duration-200 ease-out",
                  "hover:bg-gt-yellow-hover hover:shadow-[0_0_24px_rgba(255,120,0,0.3)] active:scale-[0.98]",
                  "sm:w-auto"
                )}
              >
                Ver vitrina
                <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
              </Link>
            )}

            <nav
              aria-label="Políticas legales"
              className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:justify-end"
            >
              {FOOTER_LEGAL_LINKS.map((link, i) => (
                <span key={link.href} className="inline-flex items-center">
                  <Link
                    href={link.href}
                    className="inline-flex min-h-11 items-center type-kicker text-gt-text-secondary transition-colors duration-200 touch-manipulation hover:text-gt-yellow md:text-xs"
                  >
                    {link.label}
                  </Link>
                  {i < FOOTER_LEGAL_LINKS.length - 1 && (
                    <span className="mx-3 hidden text-gt-border-accent md:inline" aria-hidden>
                      ·
                    </span>
                  )}
                </span>
              ))}
              <span className="inline-flex items-center">
                <span className="mx-3 hidden text-gt-border-accent md:inline" aria-hidden>
                  ·
                </span>
                <button
                  type="button"
                  onClick={openCookiePreferences}
                  className="inline-flex min-h-11 items-center type-kicker text-gt-text-secondary transition-colors duration-200 touch-manipulation hover:text-gt-yellow md:text-xs"
                >
                  Cookies
                </button>
              </span>
            </nav>
          </div>
        </div>
      </div>

      <div className="relative border-t border-gt-border/50 bg-gt-surface/25">
        <p className="mx-auto max-w-7xl px-4 py-3 text-center type-kicker text-gt-text-muted sm:px-6 lg:px-8">
          Desarrollado por{" "}
          <span className="text-gt-text-secondary">Alvarez Labs</span>
        </p>
      </div>
    </footer>
  );
}
