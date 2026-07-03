import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="mt-2 text-muted">No encontramos lo que buscabas en el catálogo.</p>
      <Button className="mt-6" asChild>
        <Link href="/catalog">Volver al catálogo</Link>
      </Button>
    </div>
  );
}
