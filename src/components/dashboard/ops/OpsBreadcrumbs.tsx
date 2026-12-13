"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import type { DashboardNavItem } from "@/lib/auth/permissions";

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function sectionFor(
  pathname: string,
  items: readonly DashboardNavItem[]
): DashboardNavItem | null {
  return (
    [...items]
      .sort((a, b) => b.href.length - a.href.length)
      .find((item) => isActivePath(pathname, item.href)) ?? null
  );
}

function detailLabel(pathname: string, sectionHref: string): string | null {
  if (!pathname.startsWith(`${sectionHref}/`)) return null;
  const rest = pathname.slice(sectionHref.length + 1);
  const segment = rest.split("/")[0];
  if (!segment) return null;
  if (segment === "nuevo") return "Nuevo";
  return decodeURIComponent(segment);
}

export function OpsBreadcrumbs({
  navItems,
}: {
  navItems: readonly DashboardNavItem[];
}) {
  const pathname = usePathname();
  const section = sectionFor(pathname, navItems);
  const detail = section ? detailLabel(pathname, section.href) : null;

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          {pathname === "/dashboard" ? (
            <BreadcrumbPage>Panel</BreadcrumbPage>
          ) : (
            <BreadcrumbLink asChild>
              <Link href="/dashboard">Panel</Link>
            </BreadcrumbLink>
          )}
        </BreadcrumbItem>
        {section && section.href !== "/dashboard" ? (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {detail ? (
                <BreadcrumbLink asChild>
                  <Link href={section.href}>{section.label}</Link>
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>{section.label}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </>
        ) : null}
        {detail ? (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="max-w-[200px] sm:max-w-[320px]">
                {detail}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </>
        ) : null}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
