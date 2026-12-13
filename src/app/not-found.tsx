import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-sm text-gt-text-muted">404</p>
      <h1 className="mt-2 text-2xl font-bold">Caso sin resolver</h1>
      <p className="mt-2 max-w-md text-muted">
        Esta página no existe en Gadget Technology. Revisá el enlace o buscá en el catálogo.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button asChild>
          <Link href="/catalog">Volver al catálogo</Link>
        </Button>
        <Button variant="outline" asChild>
          <a
            href={buildWhatsAppUrl({ type: "404" })}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle className="h-4 w-4" />
            Consultar por WhatsApp
          </a>
        </Button>
      </div>
    </div>
  );
}
