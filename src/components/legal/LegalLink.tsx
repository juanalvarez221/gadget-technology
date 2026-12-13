"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { captureLegalReturn } from "@/lib/legalReturn";

type LegalLinkProps = Omit<ComponentProps<typeof Link>, "onClick"> & {
  onClick?: ComponentProps<typeof Link>["onClick"];
};

/**
 * Link to a legal policy that remembers the current page + scroll
 * so PolicyReturnNav can send the shopper back exactly.
 */
export function LegalLink({ onClick, href, ...props }: LegalLinkProps) {
  const pathname = usePathname();

  return (
    <Link
      href={href}
      {...props}
      onClick={(event) => {
        const search =
          typeof window !== "undefined" ? window.location.search : "";
        captureLegalReturn(pathname, search);
        onClick?.(event);
      }}
    />
  );
}
