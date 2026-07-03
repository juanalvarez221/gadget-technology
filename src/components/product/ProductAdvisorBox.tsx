import Link from "next/link";
import { ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ProductAdvisorBox() {
  return (
    <div className="lab-panel rounded-xl p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet/25 bg-violet/10">
          <ScanSearch className="h-5 w-5 text-violet" />
        </div>
        <div>
          <h3 className="font-semibold">¿No estás seguro de que este sea el indicado?</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Dinos para qué lo necesitas y te ayudamos a compararlo con otras opciones del catálogo.
            Comprar tecnología no debería sentirse como adivinar.
          </p>
          <Button className="mt-4" variant="secondary" asChild>
            <Link href="/advisor">Asesórate con Gadget</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
