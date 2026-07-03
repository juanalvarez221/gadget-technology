import Link from "next/link";
import { GadgetLogo } from "@/components/shared/GadgetLogo";
import { NAV_LINKS, LAB_TAGLINE } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-border/80 bg-background-secondary/80">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link
              href="/"
              className="inline-flex rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gt-yellow"
            >
              <GadgetLogo size="md" />
            </Link>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-gt-text-secondary">
              {LAB_TAGLINE}
            </p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
              Tienda de tecnología con asesoría experta. Gadget te ayuda a elegir el equipo
              correcto según tu uso y presupuesto — explora, compara y compra con confianza.
            </p>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Navegación</h4>
            <ul className="space-y-2 text-sm text-muted">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="transition hover:text-cyan">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Servicios</h4>
            <ul className="space-y-2 text-sm text-muted">
              <li>
                <Link href="/advisor" className="transition hover:text-cyan">Asesórate con Gadget</Link>
              </li>
              <li>
                <Link href="/compare" className="transition hover:text-cyan">Comparar productos</Link>
              </li>
              <li>
                <Link href="/catalog" className="transition hover:text-cyan">Catálogo completo</Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-border/60 pt-6 text-center text-xs text-muted">
          <p>© {new Date().getFullYear()} Gadget Technology · Colombia</p>
        </div>
      </div>
    </footer>
  );
}
