import Link from "next/link";
import { cn } from "@/lib/cn";
import { LEGAL_TABS, type LegalTabId } from "@/lib/legalRoutes";
import { PolicyReturnNav } from "@/components/legal/PolicyReturnNav";

interface PolicyTabsProps {
  active: LegalTabId;
}

export function PolicyTabs({ active }: PolicyTabsProps) {
  return (
    <nav
      aria-label="Políticas legales"
      className="inline-flex flex-wrap gap-1 rounded-xl border border-gt-border bg-gt-surface/80 p-1"
    >
      {LEGAL_TABS.map((tab) => {
        const isActive = tab.id === active;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "rounded-lg px-4 py-2 type-kicker transition-colors duration-200",
              isActive
                ? "bg-gt-yellow font-semibold text-gt-bg"
                : "text-gt-text-secondary hover:bg-gt-surface-elevated hover:text-foreground"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

interface PolicySectionProps {
  id?: string;
  title: string;
  children: React.ReactNode;
}

export function PolicySection({ id, title, children }: PolicySectionProps) {
  return (
    <section id={id} className="scroll-mt-28">
      <h2 className="type-h4 font-display font-bold text-foreground">
        {title}
      </h2>
      <div className="type-body-sm mt-4 max-w-prose space-y-3 text-gt-text-secondary [&_li]:ml-4 [&_li]:list-disc [&_ul]:space-y-2">
        {children}
      </div>
    </section>
  );
}

interface PolicyDocumentProps {
  activeTab: LegalTabId;
  title: string;
  updatedAt: string;
  children: React.ReactNode;
}

export function PolicyDocument({ activeTab, title, updatedAt, children }: PolicyDocumentProps) {
  return (
    <div>
      <PolicyReturnNav />
      <article className="lab-card-glow overflow-hidden rounded-2xl border border-gt-border-accent bg-gt-surface/60">
        <header className="border-b border-gt-border px-5 py-5 sm:px-8 sm:py-6">
          <PolicyTabs active={activeTab} />
          <h1 className="type-h2 mt-5 text-foreground">
            {title}
          </h1>
          <p className="type-kicker mt-2 text-gt-text-muted">
            Última actualización · {updatedAt}
          </p>
        </header>
        <div className="space-y-8 px-5 py-6 sm:px-8 sm:py-8">{children}</div>
      </article>
    </div>
  );
}
