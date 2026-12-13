import { cn } from "@/lib/cn";

interface HomeViewportSectionProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  id?: string;
}

/**
 * Sección de home en flujo de documento natural.
 * No bloquea altura ni crea scroll anidado: el scroll lo hace siempre la página.
 * `snap` alinea con HomeSnapScroll (proximity).
 */
export function HomeViewportSection({
  children,
  className,
  innerClassName,
  id,
  snap = true,
}: HomeViewportSectionProps & { snap?: boolean }) {
  return (
    <section
      id={id}
      className={cn(
        "relative z-10 w-full scroll-mt-20",
        snap && "snap-start",
        className
      )}
    >
      <div className={cn("mx-auto flex w-full flex-col", innerClassName)}>
        {children}
      </div>
    </section>
  );
}

interface HomeSectionBlockProps {
  children: React.ReactNode;
  className?: string;
}

export function HomeSectionHeader({ children, className }: HomeSectionBlockProps) {
  return (
    <header
      className={cn(
        "px-4 pt-10 sm:px-6 sm:pt-12 lg:px-8 lg:pt-14",
        className
      )}
    >
      {children}
    </header>
  );
}

export function HomeSectionBody({ children, className }: HomeSectionBlockProps) {
  return (
    <div
      className={cn(
        "flex flex-col px-4 pb-12 pt-6 sm:px-6 sm:pb-14 sm:pt-8 lg:px-8 lg:pb-16",
        className
      )}
    >
      {children}
    </div>
  );
}
