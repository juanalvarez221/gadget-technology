"use client";

import Link from "next/link";
import { X, MessageSquare, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NAV_LINKS, AGENT_CTA } from "@/lib/constants";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { cn } from "@/lib/cn";

interface MobileNavProps {
  open: boolean;
  onClose: () => void;
}

export function MobileNav({ open, onClose }: MobileNavProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <nav className="absolute right-0 top-0 h-full w-72 border-l border-gt-border bg-gt-surface p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <span className="font-display font-bold">Menú</span>
          <Button
            variant="ghost"
            size="icon"
            className="cursor-pointer"
            onClick={onClose}
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
        <div className="flex flex-col gap-1">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              onClick={onClose}
              className={cn(
                "cursor-pointer rounded-lg px-3 py-3 text-sm transition hover:bg-gt-surface-elevated",
                "highlight" in link && link.highlight && "text-gt-yellow"
              )}
            >
              {link.label}
            </Link>
          ))}
        </div>
        <Button
          className="mt-6 w-full cursor-pointer border-0 bg-gt-yellow font-bold text-gt-bg hover:bg-gt-yellow-hover"
          asChild
        >
          <Link href="/advisor" onClick={onClose}>
            <MessageSquare className="h-4 w-4" />
            {AGENT_CTA}
          </Link>
        </Button>
        <Button variant="outline" className="mt-2 w-full cursor-pointer" asChild>
          <a
            href={buildWhatsAppUrl({ type: "header" })}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </a>
        </Button>
      </nav>
    </div>
  );
}
