"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Search, ShoppingCart, Menu, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GadgetLogo } from "@/components/shared/GadgetLogo";
import { CartSheet } from "@/components/cart/CartSheet";
import { NAV_LINKS, AGENT_CTA } from "@/lib/constants";
import { cn } from "@/lib/cn";
import { MobileNav } from "./MobileNav";

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300 ease-out",
          scrolled
            ? "border-b border-[rgba(245,196,0,0.12)] bg-gt-bg/85 backdrop-blur-xl"
            : "border-b border-transparent bg-transparent"
        )}
      >
        <div className="mx-auto flex h-[4.75rem] max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="group flex shrink-0 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gt-yellow"
          >
            <GadgetLogo
              size="lg"
              priority
              className="transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:opacity-90 group-active:scale-[0.97]"
            />
          </Link>

          <nav className="ml-6 hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => {
              const active =
                link.href !== "#" &&
                (pathname === link.href || pathname.startsWith(link.href + "/"));

              if ("highlight" in link && link.highlight) {
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    className="ml-1 cursor-pointer rounded-full border border-gt-border-accent px-3.5 py-1.5 text-sm font-medium text-gt-yellow transition-[background-color,border-color] duration-200 ease-out hover:bg-gt-yellow-glow active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gt-yellow"
                  >
                    {link.label}
                  </Link>
                );
              }

              return (
                <Link
                  key={link.label}
                  href={link.href}
                  className={cn(
                    "relative cursor-pointer px-3.5 py-2 text-sm transition-colors duration-200",
                    active
                      ? "font-medium text-foreground"
                      : "text-gt-text-secondary hover:text-foreground"
                  )}
                >
                  {link.label}
                  {active && (
                    <motion.span
                      layoutId="nav-indicator"
                      className="absolute inset-x-3 -bottom-[1.55rem] h-0.5 rounded-full bg-gt-yellow"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              className="hidden cursor-pointer text-gt-text-secondary hover:text-foreground sm:inline-flex"
              aria-label="Buscar"
              disabled
            >
              <Search className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="relative cursor-pointer text-gt-text-secondary hover:text-foreground"
              aria-label="Carrito"
              onClick={() => setCartOpen(true)}
            >
              <ShoppingCart className="h-5 w-5" />
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-gt-yellow font-mono text-[9px] font-bold text-gt-bg">
                0
              </span>
            </Button>

            <Button
              className="ml-1 hidden border-0 bg-gt-yellow font-bold text-gt-bg hover:bg-gt-yellow-hover hover:shadow-[0_0_20px_rgba(245,196,0,0.4)] sm:inline-flex"
              asChild
            >
              <Link href="/advisor">
                <MessageSquare className="h-4 w-4" />
                {AGENT_CTA}
              </Link>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="cursor-pointer lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Menú"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>

        <MobileNav open={mobileOpen} onClose={() => setMobileOpen(false)} />
      </header>

      <CartSheet open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
