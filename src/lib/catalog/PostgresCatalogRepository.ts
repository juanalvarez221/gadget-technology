import "server-only";
import type { Product, Certainty, UsageProfile } from "@/data/products";
import type { ProductFilterSpecs } from "@/types/filterSpecs";
import type { Category } from "@/types/category";
import { dbQuery, dbQueryOne } from "@/lib/db/pool.server";
import { belongsInStorefrontCategory } from "@/lib/catalog/productKind";
import { fillMissingProductImage } from "@/lib/catalog/localPackshot";
import type {
  CatalogPolicy,
  CatalogRelation,
  CatalogRepository,
} from "@/lib/catalog/CatalogRepository";

type ImageRow = { product_id: string; url: string; is_primary: boolean; sort_order: number };

type ProductRow = {
  id: string;
  slug: string;
  sku: string | null;
  name: string;
  brand: string;
  category: Product["category"];
  condition: Product["condition"] | null;
  usage_profile: UsageProfile;
  certainty: Certainty;
  certainty_profile: string;
  verdict: string;
  variant: Product["variant"];
  for_who: string[];
  not_for_who: string[];
  specs_highlight: string[];
  filter_specs: ProductFilterSpecs;
  amount_cop: number;
  supplier_orderable: boolean | null;
  on_hand: number | null;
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

type RelationRow = {
  kind: string;
  reason: string | null;
  note: string | null;
  target_slug: string;
};

/**
 * Products carry their current price via a lateral join on the most recent
 * `product_prices` row (mirrors the former `product_prices!inner(...)`
 * embed: a product without a price row is excluded).
 */
const PRODUCT_SELECT = `
  SELECT
    p.id, p.slug, p.sku, p.name, p.brand, p.category, p.condition, p.usage_profile,
    p.certainty, p.certainty_profile, p.verdict, p.variant, p.for_who,
    p.not_for_who, p.specs_highlight, p.filter_specs, pr.amount_cop,
    coalesce(p.supplier_orderable, true) AS supplier_orderable,
    coalesce(il.on_hand, 0) AS on_hand
  FROM public.products p
  JOIN LATERAL (
    SELECT amount_cop
    FROM public.product_prices
    WHERE product_id = p.id
    ORDER BY valid_from DESC
    LIMIT 1
  ) pr ON true
  LEFT JOIN public.inventory_levels il ON il.product_id = p.id
`;

async function loadImagesByProductId(
  productIds: string[]
): Promise<Map<string, ImageRow[]>> {
  const byProduct = new Map<string, ImageRow[]>();
  if (productIds.length === 0) return byProduct;

  const rows = await dbQuery<ImageRow>(
    `SELECT product_id, url, is_primary, sort_order
     FROM public.product_images
     WHERE product_id = ANY($1)
     ORDER BY sort_order`,
    [productIds]
  );

  for (const row of rows) {
    const list = byProduct.get(row.product_id);
    if (list) list.push(row);
    else byProduct.set(row.product_id, [row]);
  }
  return byProduct;
}

function mapProduct(row: ProductRow, images: ImageRow[]): Product {
  const sorted = [...images].sort((a, b) => a.sort_order - b.sort_order);
  const primary = sorted.find((i) => i.is_primary) ?? sorted[0];
  const gallery = sorted.filter((i) => i.url !== primary?.url).map((i) => i.url);

  const mapped = {
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    category: row.category,
    condition: row.condition ?? "new",
    price: row.amount_cop ?? 0,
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
    sku: row.sku,
    onHand: Number(row.on_hand ?? 0),
    supplierOrderable: row.supplier_orderable !== false,
  };
  return fillMissingProductImage(mapped);
}

export class PostgresCatalogRepository implements CatalogRepository {
  async listProducts(): Promise<Product[]> {
    const rows = await dbQuery<ProductRow>(
      `${PRODUCT_SELECT} WHERE p.status = 'active' ORDER BY p.slug`
    );
    const imagesByProduct = await loadImagesByProductId(rows.map((r) => r.id));
    return rows.map((row) => mapProduct(row, imagesByProduct.get(row.id) ?? []));
  }

  async getBySlug(slug: string): Promise<Product | null> {
    const row = await dbQueryOne<ProductRow>(
      `${PRODUCT_SELECT} WHERE p.slug = $1 AND p.status = 'active' LIMIT 1`,
      [slug]
    );
    if (!row) return null;
    const images = await dbQuery<ImageRow>(
      `SELECT product_id, url, is_primary, sort_order
       FROM public.product_images
       WHERE product_id = $1
       ORDER BY sort_order`,
      [row.id]
    );
    return mapProduct(row, images);
  }

  async listByCategory(category: string): Promise<Product[]> {
    const all = await this.listProducts();
    return all.filter((p) => belongsInStorefrontCategory(p, category));
  }

  async getRelations(slug: string): Promise<CatalogRelation[]> {
    const product = await dbQueryOne<{ id: string }>(
      `SELECT id FROM public.products WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    if (!product) return [];

    const rows = await dbQuery<RelationRow>(
      `SELECT r.kind, r.reason, r.note, target.slug AS target_slug
       FROM public.product_relations r
       JOIN public.products target ON target.id = r.target_product_id
       WHERE r.product_id = $1`,
      [product.id]
    );

    return rows
      .map((row) => ({
        fromSlug: slug,
        toSlug: row.target_slug ?? "",
        kind: row.kind as CatalogRelation["kind"],
        reason: row.reason ?? undefined,
        note: row.note ?? undefined,
      }))
      .filter((r) => r.toSlug);
  }

  async listCategories(): Promise<Category[]> {
    const rows = await dbQuery<CategoryRow>(
      `SELECT slug, name, icon, description, insight, cover_image, cover_image_hover
       FROM public.categories
       ORDER BY sort_order`
    );
    return rows.map((c) => ({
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
    const rows = await dbQuery<PolicyRow>(
      `SELECT key, title, body FROM public.store_policies ORDER BY key`
    );
    return rows.map((p) => ({
      key: p.key,
      title: p.title,
      body: p.body,
    }));
  }
}
