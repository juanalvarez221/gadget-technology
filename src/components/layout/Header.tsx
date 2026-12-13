"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useSmartHeader } from "@/hooks/useSmartHeader";
import { ShoppingCart, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GadgetLogo } from "@/components/shared/GadgetLogo";
import { CartSheet } from "@/components/cart/CartSheet";
import { cn } from "@/lib/cn";
import { useCart } from "@/hooks/useCart";
import { MobileNav } from "./MobileNav";
import { CatalogNavMenu } from "./CatalogNavMenu";
import { HeaderSearch } from "./HeaderSearch";
import { ScrollFadeUnderline } from "@/components/shared/ScrollFadeUnderline";

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const { count } = useCart();
  const pathname = usePathname();
  const isHome = pathname === "/";
  const reduceMotion = useReducedMotion();
  const { visible, scrolled, inHero } = useSmartHeader(isHome);
  const heroOverlay = isHome && inHero && !scrolled;
  const heroFloating = isHome && inHero && scrolled;

  const headerMotion = reduceMotion
    ? { animate: { y: visible ? 0 : "-100%" }, transition: { duration: 0 } }
    : {
        variants: {
          visible: { y: 0, transition: { duration: 0.34, ease: [0.23, 1, 0.32, 1] as const } },
          hidden: { y: "-100%", transition: { duration: 0.26, ease: [0.4, 0, 0.2, 1] as const } },
        },
        animate: visible ? "visible" : "hidden",
      };

  return (
    <>
      <motion.header
        initial={false}
        {...headerMotion}
        aria-hidden={!visible}
        inert={!visible ? true : undefined}
        className={cn(
          "fixed inset-x-0 top-0 z-50 will-change-transform transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-out pt-[env(safe-area-inset-top,0px)]",
          !visible && "pointer-events-none",
          heroOverlay &&
            "border-b border-transparent bg-transparent shadow-none backdrop-blur-none",
          heroFloating &&
            "border-b border-white/[0.06] bg-gt-bg/25 shadow-[0_8px_32px_rgba(0,0,0,0.18)] backdrop-blur-md",
          !heroOverlay &&
            !heroFloating &&
            (scrolled || !isHome
              ? "border-b border-[rgba(255,120,0,0.1)] bg-gt-bg/95 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl"
              : "border-b border-gt-border/40 bg-gt-bg/90 backdrop-blur-md")
        )}
      >
        <div className="mx-auto flex h-[4.75rem] max-w-7xl items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:gap-6 lg:px-8">
          <Link
            href="/"
            aria-label="Gadget Technology, inicio"
            className="group flex shrink-0 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gt-yellow"
          >
            <GadgetLogo
              size="lg"
              priority
              className="h-11 w-auto sm:h-14 lg:h-16 transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:opacity-90 group-active:scale-[0.97]"
            />
          </Link>

          <nav className="hidden items-center gap-0.5 lg:flex">
            <Link
              href="/"
              className={cn(
                "relative cursor-pointer px-3.5 py-2 text-sm transition-colors duration-200",
                isHome
                  ? "font-medium text-foreground"
                  : "text-gt-text-secondary hover:text-foreground"
              )}
            >
              Inicio
              {isHome && (
                <ScrollFadeUnderline className="absolute inset-x-3 -bottom-[1.55rem] h-0.5 rounded-full bg-gt-yellow" />
              )}
            </Link>
            <CatalogNavMenu />
            <Link
              href="/contacto"
              className={cn(
                "relative cursor-pointer px-3.5 py-2 text-sm transition-colors duration-200",
                pathname === "/contacto"
                  ? "font-medium text-foreground"
                  : "text-gt-text-secondary hover:text-foreground"
              )}
            >
              Contacto
              {pathname === "/contacto" && (
                <ScrollFadeUnderline className="absolute inset-x-3 -bottom-[1.55rem] h-0.5 rounded-full bg-gt-yellow" />
              )}
            </Link>
          </nav>

          <div className="hidden min-w-0 flex-1 justify-center md:flex lg:max-w-md">
            <HeaderSearch className="max-w-sm" />
          </div>

          <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
            <HeaderSearch variant="icon" className="md:hidden" />

            <Button
              variant="ghost"
              size="icon"
              className="relative h-11 w-11 cursor-pointer rounded-xl text-gt-text-secondary hover:bg-gt-surface-elevated hover:text-foreground"
              aria-label="Carrito"
              onClick={() => setCartOpen(true)}
            >
              <ShoppingCart className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gt-yellow px-1 font-mono text-[10px] font-extrabold leading-none text-gt-bg">
                  {count > 99 ? "99+" : count}
                </span>
              )}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 cursor-pointer rounded-xl text-gt-text-secondary hover:bg-gt-surface-elevated hover:text-foreground lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Menú"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>

        <MobileNav open={mobileOpen} onClose={() => setMobileOpen(false)} />
      </motion.header>

      <CartSheet open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
