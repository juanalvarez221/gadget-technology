import "server-only";
import type { Product, Certainty, UsageProfile } from "@/data/products";
import type { ProductFilterSpecs } from "@/types/filterSpecs";
import type { Category } from "@/types/category";
import { getSupabaseAdmin } from "@/lib/db/client.server";
import type {
  CatalogPolicy,
  CatalogRelation,
  CatalogRepository,
} from "@/lib/catalog/CatalogRepository";

type PriceRow = { amount_cop: number; valid_from?: string; valid_to?: string | null };
type ImageRow = { url: string; is_primary: boolean; sort_order: number };
type RelationJoinRow = {
  kind: string;
  reason: string | null;
  note: string | null;
  target: { slug: string } | null;
};

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: Product["category"];
  usage_profile: UsageProfile;
  certainty: Certainty;
  certainty_profile: string;
  verdict: string;
  variant: Product["variant"];
  for_who: string[];
  not_for_who: string[];
  specs_highlight: string[];
  filter_specs: ProductFilterSpecs;
  product_prices?: PriceRow[] | null;
  product_images?: ImageRow[] | null;
};

type CategoryRow = {
  slug: string;
  name: string;
  icon: string | null;
  description: string | null;
  insight: string | null;
  cover_image: string | null;
  cover_image_hover: string | null;
};

type PolicyRow = {
  key: string;
  title: string;
  body: string;
};

function mapProduct(row: ProductRow): Product {
  const images = [...(row.product_images ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order
  );
  const primary = images.find((i) => i.is_primary) ?? images[0];
  const gallery = images.filter((i) => i.url !== primary?.url).map((i) => i.url);
  const price = row.product_prices?.[0]?.amount_cop ?? 0;

  return {
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    category: row.category,
    price,
    usageProfile: row.usage_profile,
    certainty: row.certainty,
    certaintyProfile: row.certainty_profile,
    verdict: row.verdict,
    forWho: row.for_who ?? [],
    notForWho: row.not_for_who ?? [],
    specsHighlight: row.specs_highlight ?? [],
    filterSpecs: (row.filter_specs ?? {}) as ProductFilterSpecs,
    variant: row.variant,
    image: primary?.url ?? "",
    gallery: gallery.length ? gallery : undefined,
  };
}

const productSelect = `
  id, slug, name, brand, category, usage_profile, certainty, certainty_profile,
  verdict, variant, for_who, not_for_who, specs_highlight, filter_specs,
  product_prices!inner(amount_cop, valid_from, valid_to),
  product_images(url, is_primary, sort_order)
`;

export class SupabaseCatalogRepository implements CatalogRepository {
  async listProducts(): Promise<Product[]> {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("products")
      .select(productSelect)
      .eq("status", "active")
      .order("slug");
    if (error) throw error;
    return ((data ?? []) as unknown as ProductRow[]).map(mapProduct);
  }

  async getBySlug(slug: string): Promise<Product | null> {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("products")
      .select(productSelect)
      .eq("slug", slug)
      .eq("status", "active")
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return mapProduct(data as unknown as ProductRow);
  }

  async listByCategory(category: string): Promise<Product[]> {
    const all = await this.listProducts();
    return all.filter((p) => p.category === category);
  }

  async getRelations(slug: string): Promise<CatalogRelation[]> {
    const sb = getSupabaseAdmin();
    const { data: product, error: pErr } = await sb
      .from("products")
      .select("id, slug")
      .eq("slug", slug)
      .maybeSingle();
    if (pErr) throw pErr;
    if (!product) return [];

    const productId = (product as unknown as { id: string }).id;

    const { data, error } = await sb
      .from("product_relations")
      .select("kind, reason, note, target:target_product_id(slug)")
      .eq("product_id", productId);
    if (error) throw error;

    return ((data ?? []) as unknown as RelationJoinRow[])
      .map((row) => ({
        fromSlug: slug,
        toSlug: row.target?.slug ?? "",
        kind: row.kind as CatalogRelation["kind"],
        reason: row.reason ?? undefined,
        note: row.note ?? undefined,
      }))
      .filter((r) => r.toSlug);
  }

  async listCategories(): Promise<Category[]> {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("categories")
      .select("*")
      .order("sort_order");
    if (error) throw error;
    return ((data ?? []) as unknown as CategoryRow[]).map((c) => ({
      id: c.slug,
      slug: c.slug,
      name: c.name,
      icon: c.icon ?? "Laptop",
      description: c.description ?? "",
      insight: c.insight ?? "",
      coverImage: c.cover_image ?? undefined,
      coverImageHover: c.cover_image_hover ?? undefined,
    }));
  }

  async getPolicies(): Promise<CatalogPolicy[]> {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb.from("store_policies").select("*").order("key");
    if (error) throw error;
    return ((data ?? []) as unknown as PolicyRow[]).map((p) => ({
      key: p.key,
      title: p.title,
      body: p.body,
    }));
  }
}
