import { SectionHeader } from "@/components/shared/SectionHeader";
import { products } from "@/data/products";

export function CatalogHeader() {
  const count = products.length;

  return (
    <SectionHeader
      badge="Catálogo seleccionado"
      title={`${count} equipos. Cero relleno.`}
      description={`${count} productos en catálogo — cada uno validado por Gadget para un uso concreto. Filtrá por categoría, marca o presupuesto.`}
    />
  );
}
