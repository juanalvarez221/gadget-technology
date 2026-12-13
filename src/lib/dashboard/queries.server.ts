import "server-only";
import { getCatalogRepository } from "@/lib/catalog";
import { dbQuery, dbQueryOne } from "@/lib/db/pool.server";
import { getCatalogProvider, hasDatabaseEnv } from "@/lib/env.server";
import { parseRoles, type AppRole } from "@/lib/auth/permissions";
import {
  formatDwell,
  humanizeSlug,
  labelForStorePath,
  pctChange,
} from "@/lib/dashboard/metricsFormat";
import { fillMissingProductImage } from "@/lib/catalog/localPackshot";

/**
 * Read models for the admin surface.
 *
 * Catalog data always comes from `CatalogRepository`, so the panel shows the
 * same source of truth as the storefront (seed or Postgres). Operational data
 * lives only in Postgres; when it is not configured every snapshot reports
 * `available: false` and the UI renders an empty state instead of inventing
 * numbers.
 *
 * Rows are shaped as DTOs on purpose: chat transcripts and customer contact
 * details are deliberately not projected into the dashboard.
 */

const LOW_STOCK_THRESHOLD = 5;
const RECENT_LIMIT = 500;

export interface CatalogOverview {
  provider: "seed" | "postgres";
  totalProducts: number;
  totalCategories: number;
  averagePriceCop: number;
  recommendedCount: number;
  byCategory: Array<{ slug: string; name: string; count: number; share: number }>;
}

export interface CatalogProductRow {
  slug: string;
  sku: string | null;
  name: string;
  brand: string;
  category: string;
  condition: "new" | "refurbished";
  priceCop: number;
  costCop: number | null;
  variant: string;
  certainty: string;
}

export interface CategoryAdminRow {
  slug: string;
  name: string;
  icon: string | null;
  description: string | null;
  insight: string | null;
  coverImage: string | null;
  coverImageHover: string | null;
  sortOrder: number;
  productCount: number;
}

export interface InventoryRow {
  slug: string;
  name: string;
  category: string;
  onHand: number;
  reserved: number;
  available: number;
  updatedAt: string | null;
}

export interface InventorySnapshot {
  available: boolean;
  threshold: number;
  rows: InventoryRow[];
  lowStock: InventoryRow[];
}

/** Fila del grid de Inventario. Sin copy largo: 1.500+ SKUs tienen que pintar. */
export interface InventoryHubListItem {
  slug: string;
  sku: string | null;
  name: string;
  brand: string;
  category: string;
  condition: "new" | "refurbished";
  priceCop: number;
  costCop: number | null;
  image: string;
  onHand: number;
  eleventaOnHand: number;
  pendingOpen: number;
  reserved: number;
  /** Vendible = eleventa − pendiente − reservado */
  available: number;
  updatedAt: string | null;
  status: "active" | "draft" | "archived";
}

/** Ficha completa para el formulario de alta/edición. */
export interface InventoryHubProduct extends InventoryHubListItem {
  id: string;
  usageProfile: string;
  certainty: string;
  certaintyProfile: string;
  verdict: string;
  variant: string;
  specsHighlight: string;
  forWho: string;
  notForWho: string;
  gallery: string[];
  supplierOrderable: boolean;
  createdAt: string | null;
  productUpdatedAt: string | null;
  filterSpecs: Record<string, unknown>;
}

export interface InventoryHub {
  available: boolean;
  threshold: number;
  categories: CategoryAdminRow[];
  products: InventoryHubListItem[];
  drafts: InventoryHubListItem[];
  lowStockCount: number;
  zeroStockCount: number;
  openPendingCount: number;
  /** Máximo eleventa_synced_at del inventario (última lectura POS). */
  lastEleventaSyncAt: string | null;
}

export type DashboardPaymentMethod = "cod" | "wompi" | "manual" | "unknown";

export interface OrderLineItem {
  slug: string;
  name: string;
  sku: string | null;
  unitPriceCop: number;
  quantity: number;
  imageUrl: string | null;
}

export interface OrderPaymentInfo {
  method: DashboardPaymentMethod;
  methodLabel: string;
  /** Estado en `payments` (Wompi/manual); null si no hay fila. */
  providerStatus: string | null;
  providerTransactionId: string | null;
  approvedAt: string | null;
  amountCop: number | null;
  proofUrl: string | null;
  proofUploadedAt: string | null;
  provider: string | null;
  /** Comprobantes subidos (incluye rechazados). */
  proofAttempts: number;
  proofRejectedAt: string | null;
  proofRejectionReason: string | null;
  /** Otros pedidos donde se subió exactamente el mismo archivo. */
  proofDuplicateOf: string[];
  bankReference: string | null;
  verifiedAmountCop: number | null;
  verifiedBy: string | null;
}

export interface OrderStatusHistoryEntry {
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  actor: string | null;
  createdAt: string;
}

export interface OrderRow {
  id: string;
  reference: string;
  status: string;
  subtotalCop: number;
  itemCount: number;
  createdAt: string;
  paidAt: string | null;
  confirmedAt: string | null;
  preparingAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  refundedAt: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  customerDocument: string | null;
  customerName: string;
  firstName: string | null;
  lastName: string | null;
  city: string | null;
  region: string | null;
  address: string | null;
  address2: string | null;
  notes: string | null;
  payment: OrderPaymentInfo;
  items: OrderLineItem[];
  statusHistory: OrderStatusHistoryEntry[];
  couponCode: string | null;
  discountCop: number;
  merchandiseCop: number;
  freeShipping: boolean;
  shippingCop: number;
  shippingZone: "valle_aburra" | "national" | null;
}

export interface OrdersSnapshot {
  available: boolean;
  rows: OrderRow[];
  total: number;
  byStatus: Array<{ status: string; count: number }>;
}

export interface CustomerOrderItem {
  slug: string;
  name: string;
  sku: string | null;
  unitPriceCop: number;
  quantity: number;
  imageUrl: string | null;
}

export interface CustomerOrderRow {
  id: string;
  reference: string;
  status: string;
  subtotalCop: number;
  itemCount: number;
  createdAt: string;
  paidAt: string | null;
  deliveredAt: string | null;
  feedbackScore: number | null;
  payment: OrderPaymentInfo;
  items: CustomerOrderItem[];
}

export interface CustomerRow {
  /** Documento, email en minúsculas, o `tel:…` si no hay correo. */
  id: string;
  document: string | null;
  email: string | null;
  phone: string | null;
  displayName: string;
  city: string | null;
  region: string | null;
  address: string | null;
  orderCount: number;
  totalSpentCop: number;
  lastOrderAt: string;
  lastStatus: string;
  averageTicketCop: number;
  hasAccount: boolean;
  orders: CustomerOrderRow[];
}

export interface CustomersSnapshot {
  available: boolean;
  rows: CustomerRow[];
  totalCustomers: number;
  totalOrders: number;
  repeatCustomers: number;
  totalRevenueCop: number;
}

export interface ConversationRow {
  id: string;
  createdAt: string;
  lastMessageAt: string | null;
  linkedToAccount: boolean;
}

export interface ConversationsSnapshot {
  available: boolean;
  rows: ConversationRow[];
  totalSessions: number;
  totalMessages: number;
}

export interface AiUsageSnapshot {
  available: boolean;
  calls: number;
  failures: number;
  estimatedCostUsd: number;
}

export interface AccessRow {
  userId: string;
  email: string | null;
  displayName: string | null;
  roles: AppRole[];
  createdAt: string | null;
}

export interface AccessSnapshot {
  available: boolean;
  rows: AccessRow[];
}

export interface ProductEngagementRow {
  productSlug: string;
  productName: string;
  views: number;
  uniqueSessions: number;
  avgDwellMs: number;
  addToCarts: number;
  unitsSold: number;
  revenueCop: number;
  viewsDeltaPct: number | null;
}

export interface PageEngagementRow {
  path: string;
  label: string;
  views: number;
  uniqueSessions: number;
  avgDwellMs: number;
  viewsDeltaPct: number | null;
}

export interface MetricInsight {
  id: string;
  tone: "neutral" | "up" | "down" | "warn";
  title: string;
  detail: string;
}

export interface FunnelDayRow {
  day: string;
  productViews: number;
  pageViews: number;
  uniqueSessions: number;
  addToCarts: number;
  checkoutStarts: number;
  ordersPaid: number;
  revenueCop: number;
  avgDwellMs: number;
  avgPageDwellMs: number;
}

export interface MetricsSnapshot {
  available: boolean;
  rangeDays: number;
  topProducts: ProductEngagementRow[];
  topPages: PageEngagementRow[];
  insights: MetricInsight[];
  funnel: FunnelDayRow[];
  totals: {
    views: number;
    pageViews: number;
    sessions: number;
    addToCarts: number;
    ordersPaid: number;
    revenueCop: number;
    avgDwellMs: number;
    avgPageDwellMs: number;
    viewsDeltaPct: number | null;
    dwellDeltaPct: number | null;
    ordersDeltaPct: number | null;
  };
}

export async function getCatalogOverview(): Promise<CatalogOverview> {
  const repository = getCatalogRepository();
  const [products, categories] = await Promise.all([
    repository.listProducts(),
    repository.listCategories(),
  ]);

  const total = products.length;
  const priceSum = products.reduce((sum, product) => sum + product.price, 0);
  const byCategory = categories
    .map((category) => {
      const count = products.filter((p) => p.category === category.slug).length;
      return {
        slug: category.slug,
        name: category.name,
        count,
        share: total === 0 ? 0 : Math.round((count / total) * 100),
      };
    })
    .sort((a, b) => b.count - a.count);

  return {
    provider: getCatalogProvider(),
    totalProducts: total,
    totalCategories: categories.length,
    averagePriceCop: total === 0 ? 0 : Math.round(priceSum / total),
    recommendedCount: products.filter((p) => p.variant === "recommended").length,
    byCategory,
  };
}

export async function getCatalogProducts(): Promise<CatalogProductRow[]> {
  const repo = getCatalogRepository();
  const [products, categories] = await Promise.all([
    repo.listProducts(),
    repo.listCategories(),
  ]);
  const categoryName = new Map(categories.map((c) => [c.slug, c.name]));
  const costBySlug = new Map<string, number | null>();
  if (hasDatabaseEnv()) {
    const costRows = await dbQuery<{ slug: string; cost_cop: number | string | null }>(
      `SELECT slug, cost_cop FROM public.products`
    );
    for (const row of costRows) {
      const n =
        row.cost_cop === null || row.cost_cop === undefined || row.cost_cop === ""
          ? null
          : Number(row.cost_cop);
      costBySlug.set(row.slug, Number.isFinite(n) ? n : null);
    }
  }

  return products
    .map((product) => ({
      slug: product.slug,
      sku: product.sku ?? null,
      name: product.name,
      brand: product.brand,
      category: categoryName.get(product.category) ?? product.category,
      condition: product.condition ?? "new",
      priceCop: product.price,
      costCop: costBySlug.get(product.slug) ?? null,
      variant: product.variant,
      certainty: product.certainty,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

type CategoryAdminJoinRow = {
  slug: string;
  name: string;
  icon: string | null;
  description: string | null;
  insight: string | null;
  cover_image: string | null;
  cover_image_hover: string | null;
  sort_order: number;
  product_count: string | number;
};

/**
 * Categories straight from Postgres (not the seed/postgres `CatalogRepository`
 * switch): category management always writes to the database, so admins need
 * the real table state regardless of `CATALOG_PROVIDER`.
 */
export async function getCategoriesForAdmin(): Promise<CategoryAdminRow[]> {
  if (!hasDatabaseEnv()) return [];

  try {
    const rows = await dbQuery<CategoryAdminJoinRow>(
      `SELECT c.slug, c.name, c.icon, c.description, c.insight,
              c.cover_image, c.cover_image_hover, c.sort_order,
              COUNT(p.id) FILTER (WHERE p.status = 'active') AS product_count
       FROM public.categories c
       LEFT JOIN public.products p ON p.category = c.slug
       GROUP BY c.slug, c.name, c.icon, c.description, c.insight,
                c.cover_image, c.cover_image_hover, c.sort_order
       ORDER BY c.sort_order, c.name`
    );

    return rows.map((row) => ({
      slug: row.slug,
      name: row.name,
      icon: row.icon,
      description: row.description,
      insight: row.insight,
      coverImage: row.cover_image,
      coverImageHover: row.cover_image_hover,
      sortOrder: row.sort_order,
      productCount: Number(row.product_count ?? 0),
    }));
  } catch {
    return [];
  }
}

type InventoryJoinRow = {
  on_hand: number;
  reserved: number;
  updated_at: string | null;
  slug: string;
  name: string;
  category: string;
};

export async function getInventorySnapshot(): Promise<InventorySnapshot> {
  const empty: InventorySnapshot = {
    available: false,
    threshold: LOW_STOCK_THRESHOLD,
    rows: [],
    lowStock: [],
  };
  if (!hasDatabaseEnv()) return empty;

  try {
    const data = await dbQuery<InventoryJoinRow>(
      `SELECT il.on_hand, il.reserved, il.updated_at, p.slug, p.name, p.category
       FROM public.inventory_levels il
       JOIN public.products p ON p.id = il.product_id
       WHERE p.status = 'active'
       ORDER BY il.on_hand ASC`
    );

    const rows: InventoryRow[] = data.map((row) => ({
      slug: row.slug,
      name: row.name,
      category: row.category,
      onHand: row.on_hand,
      reserved: row.reserved,
      available: Math.max(0, row.on_hand - row.reserved),
      updatedAt: row.updated_at,
    }));

    return {
      available: true,
      threshold: LOW_STOCK_THRESHOLD,
      rows,
      lowStock: rows.filter((row) => row.available <= LOW_STOCK_THRESHOLD),
    };
  } catch {
    return empty;
  }
}

type InventoryHubListRow = {
  slug: string;
  sku: string | null;
  name: string;
  brand: string;
  category: string;
  condition: string | null;
  status: string;
  price_cop: number | string | null;
  cost_cop: number | string | null;
  image: string | null;
  on_hand: number | null;
  eleventa_on_hand: number | null;
  reserved: number | null;
  pending_open: number | string | null;
  updated_at: string | null;
};

type InventoryHubJoinRow = InventoryHubListRow & {
  id: string;
  usage_profile: string;
  certainty: string;
  certainty_profile: string;
  verdict: string;
  variant: string;
  for_who: string[] | null;
  not_for_who: string[] | null;
  specs_highlight: string[] | null;
  supplier_orderable: boolean | null;
  created_at: string | null;
  product_updated_at: string | null;
  filter_specs: Record<string, unknown> | null;
};

function mapHubListItem(row: InventoryHubListRow): InventoryHubListItem {
  const onHand = Number(row.on_hand ?? 0);
  const eleventaOnHand = Number(row.eleventa_on_hand ?? onHand);
  const reserved = Number(row.reserved ?? 0);
  const pendingOpen = Number(row.pending_open ?? 0);
  const condition = row.condition === "refurbished" ? "refurbished" : "new";
  const status =
    row.status === "draft" || row.status === "archived" ? row.status : "active";
  const costRaw = row.cost_cop;
  const costCop =
    costRaw === null || costRaw === undefined || costRaw === ""
      ? null
      : Number(costRaw);
  return {
    slug: row.slug,
    sku: row.sku,
    name: row.name,
    brand: row.brand,
    category: row.category,
    condition,
    priceCop: Number(row.price_cop ?? 0),
    costCop: Number.isFinite(costCop) ? costCop : null,
    image: fillMissingProductImage({
      slug: row.slug,
      sku: row.sku,
      name: row.name,
      image: row.image ?? "",
    }).image,
    onHand,
    eleventaOnHand,
    pendingOpen,
    reserved,
    available: Math.max(0, eleventaOnHand - pendingOpen - reserved),
    updatedAt: row.updated_at,
    status,
  };
}

function mapHubProduct(
  row: InventoryHubJoinRow,
  gallery: string[] = []
): InventoryHubProduct {
  return {
    ...mapHubListItem(row),
    id: row.id,
    usageProfile: row.usage_profile || "general",
    certainty: row.certainty || "medio",
    certaintyProfile: row.certainty_profile ?? "",
    verdict: row.verdict ?? "",
    variant: row.variant || "standard",
    specsHighlight: (row.specs_highlight ?? []).join(", "),
    forWho: (row.for_who ?? []).join(", "),
    notForWho: (row.not_for_who ?? []).join(", "),
    gallery,
    supplierOrderable: row.supplier_orderable !== false,
    createdAt: row.created_at,
    productUpdatedAt: row.product_updated_at,
    filterSpecs:
      row.filter_specs && typeof row.filter_specs === "object"
        ? row.filter_specs
        : {},
  };
}

const HUB_FROM_SQL = `
  FROM public.products p
  LEFT JOIN LATERAL (
    SELECT amount_cop FROM public.product_prices
    WHERE product_id = p.id AND valid_to IS NULL
    ORDER BY valid_from DESC LIMIT 1
  ) pr ON true
  LEFT JOIN LATERAL (
    SELECT url FROM public.product_images
    WHERE product_id = p.id AND is_primary = true
    ORDER BY sort_order LIMIT 1
  ) img ON true
  LEFT JOIN public.inventory_levels il ON il.product_id = p.id
  LEFT JOIN (
    SELECT product_id, COALESCE(SUM(quantity), 0)::int AS pending_open
    FROM public.inventory_web_pending
    WHERE status = 'open'
    GROUP BY product_id
  ) pend ON pend.product_id = p.id
`;

const HUB_LIST_SQL = `
  SELECT p.slug, p.sku, p.name, p.brand, p.category,
         p.condition::text AS condition, p.status::text AS status,
         COALESCE(pr.amount_cop, 0) AS price_cop,
         p.cost_cop,
         img.url AS image,
         COALESCE(il.on_hand, 0) AS on_hand,
         COALESCE(il.eleventa_on_hand, COALESCE(il.on_hand, 0)) AS eleventa_on_hand,
         COALESCE(il.reserved, 0) AS reserved,
         COALESCE(pend.pending_open, 0) AS pending_open,
         GREATEST(p.updated_at, COALESCE(il.updated_at, p.updated_at)) AS updated_at
  ${HUB_FROM_SQL}
`;

const HUB_PRODUCT_SQL = `
  SELECT p.id, p.slug, p.sku, p.name, p.brand, p.category,
         p.condition::text AS condition, p.status::text AS status,
         COALESCE(p.usage_profile::text, 'general') AS usage_profile,
         COALESCE(p.certainty::text, 'medio') AS certainty,
         COALESCE(p.certainty_profile, '') AS certainty_profile,
         COALESCE(p.verdict, '') AS verdict,
         COALESCE(p.variant::text, 'standard') AS variant,
         p.for_who, p.not_for_who, p.specs_highlight,
         COALESCE(pr.amount_cop, 0) AS price_cop,
         p.cost_cop,
         COALESCE(p.supplier_orderable, true) AS supplier_orderable,
         p.created_at,
         p.updated_at AS product_updated_at,
         COALESCE(p.filter_specs, '{}'::jsonb) AS filter_specs,
         img.url AS image,
         COALESCE(il.on_hand, 0) AS on_hand,
         COALESCE(il.eleventa_on_hand, COALESCE(il.on_hand, 0)) AS eleventa_on_hand,
         COALESCE(il.reserved, 0) AS reserved,
         COALESCE(pend.pending_open, 0) AS pending_open,
         GREATEST(p.updated_at, COALESCE(il.updated_at, p.updated_at)) AS updated_at
  ${HUB_FROM_SQL}
`;

/** Hub unificado: categorías + productos activos/draft + niveles de stock. */
export async function getInventoryHub(): Promise<InventoryHub> {
  const empty: InventoryHub = {
    available: false,
    threshold: LOW_STOCK_THRESHOLD,
    categories: [],
    products: [],
    drafts: [],
    lowStockCount: 0,
    zeroStockCount: 0,
    openPendingCount: 0,
    lastEleventaSyncAt: null,
  };
  if (!hasDatabaseEnv()) return empty;

  try {
    const [categories, productRows, pendingCount, syncMeta] = await Promise.all([
      getCategoriesForAdmin(),
      dbQuery<InventoryHubListRow>(
        `${HUB_LIST_SQL}
         WHERE p.status IN ('active', 'draft')
         ORDER BY p.name`
      ),
      dbQueryOne<{ n: string | number }>(
        `SELECT count(*)::int AS n FROM public.inventory_web_pending WHERE status = 'open'`
      ),
      dbQueryOne<{ last_sync: string | null }>(
        `SELECT max(eleventa_synced_at) AS last_sync FROM public.inventory_levels`
      ),
    ]);

    const all = productRows.map(mapHubListItem);
    const products = all.filter((p) => p.status === "active");
    const drafts = all.filter((p) => p.status === "draft");

    return {
      available: true,
      threshold: LOW_STOCK_THRESHOLD,
      categories,
      products,
      drafts,
      lowStockCount: products.filter((p) => p.available <= LOW_STOCK_THRESHOLD)
        .length,
      zeroStockCount: products.filter((p) => p.available <= 0).length,
      openPendingCount: Number(pendingCount?.n ?? 0),
      lastEleventaSyncAt: syncMeta?.last_sync ?? null,
    };
  } catch {
    return empty;
  }
}

/** Ficha completa de un SKU para el formulario de Inventario. */
export async function getInventoryProductBySlug(
  slug: string
): Promise<InventoryHubProduct | null> {
  if (!hasDatabaseEnv()) return null;
  try {
    const [row, galleryRows] = await Promise.all([
      dbQueryOne<InventoryHubJoinRow>(
        `${HUB_PRODUCT_SQL}
         WHERE p.slug = $1 AND p.status IN ('active', 'draft')
         LIMIT 1`,
        [slug]
      ),
      dbQuery<{ url: string }>(
        `SELECT pi.url
         FROM public.product_images pi
         INNER JOIN public.products p ON p.id = pi.product_id
         WHERE p.slug = $1 AND pi.is_primary = false
         ORDER BY pi.sort_order, pi.created_at`,
        [slug]
      ),
    ]);
    return row
      ? mapHubProduct(
          row,
          galleryRows.map((item) => item.url)
        )
      : null;
  } catch {
    return null;
  }
}

type OrderJoinRow = {
  id: string;
  reference: string;
  status: string;
  subtotal_cop: number;
  created_at: string;
  paid_at: string | null;
  confirmed_at: string | null;
  preparing_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  refunded_at: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  customer_document: string | null;
  shipping_snapshot: unknown;
  item_count: number | string;
  coupon_code: string | null;
  discount_cop: number;
  merchandise_cop: number;
  free_shipping: boolean;
  shipping_cop: number | null;
  shipping_zone: string | null;
};

type OrderHistoryDbRow = {
  order_id: string;
  from_status: string | null;
  to_status: string;
  reason: string | null;
  actor: string | null;
  created_at: string;
};

type OrderItemDbRow = {
  order_id: string;
  product_slug: string;
  product_name: string;
  sku: string | null;
  unit_price_cop: number;
  quantity: number;
  image_url: string | null;
};

type PaymentDbRow = {
  order_id: string;
  status: string;
  provider: string;
  provider_transaction_id: string | null;
  approved_at: string | null;
  amount_cop: number;
  proof_url: string | null;
  proof_uploaded_at: string | null;
  proof_attempts: number | null;
  proof_rejected_at: string | null;
  proof_rejection_reason: string | null;
  proof_duplicate_of: string[] | null;
  bank_reference: string | null;
  verified_amount_cop: number | null;
  verified_by: string | null;
};

async function loadOrderItemsByOrderIds(
  orderIds: string[]
): Promise<Map<string, OrderLineItem[]>> {
  const itemsByOrder = new Map<string, OrderLineItem[]>();
  if (orderIds.length === 0) return itemsByOrder;

  const itemRows = await dbQuery<OrderItemDbRow>(
    `SELECT oi.order_id, oi.product_slug, oi.product_name, oi.sku,
            oi.unit_price_cop, oi.quantity,
            (
              SELECT pi.url
              FROM public.products p
              JOIN public.product_images pi
                ON pi.product_id = p.id AND pi.is_primary = true
              WHERE p.slug = oi.product_slug
              ORDER BY pi.sort_order
              LIMIT 1
            ) AS image_url
     FROM public.order_items oi
     WHERE oi.order_id = ANY($1::uuid[])
     ORDER BY oi.created_at`,
    [orderIds]
  );

  for (const item of itemRows) {
    const list = itemsByOrder.get(item.order_id) ?? [];
    list.push({
      slug: item.product_slug,
      name: item.product_name,
      sku: item.sku,
      unitPriceCop: item.unit_price_cop,
      quantity: item.quantity,
      imageUrl: item.image_url,
    });
    itemsByOrder.set(item.order_id, list);
  }
  return itemsByOrder;
}

async function loadPaymentsByOrderIds(
  orderIds: string[]
): Promise<Map<string, PaymentDbRow>> {
  const byOrder = new Map<string, PaymentDbRow>();
  if (orderIds.length === 0) return byOrder;

  const rows = await dbQuery<PaymentDbRow>(
    `SELECT DISTINCT ON (p.order_id)
            p.order_id, p.status::text AS status, p.provider,
            p.provider_transaction_id, p.approved_at, p.amount_cop,
            p.proof_url, p.proof_uploaded_at, p.proof_attempts,
            p.proof_rejected_at, p.proof_rejection_reason,
            p.bank_reference, p.verified_amount_cop, p.verified_by,
            CASE WHEN p.proof_sha256 IS NULL THEN NULL ELSE ARRAY(
              SELECT DISTINCT d.reference FROM public.payments d
              WHERE d.proof_sha256 = p.proof_sha256 AND d.order_id <> p.order_id
              LIMIT 5
            ) END AS proof_duplicate_of
     FROM public.payments p
     WHERE p.order_id = ANY($1::uuid[])
     ORDER BY p.order_id, p.created_at DESC`,
    [orderIds]
  );
  for (const row of rows) byOrder.set(row.order_id, row);
  return byOrder;
}

async function loadStatusHistoryByOrderIds(
  orderIds: string[]
): Promise<Map<string, OrderStatusHistoryEntry[]>> {
  const byOrder = new Map<string, OrderStatusHistoryEntry[]>();
  if (orderIds.length === 0) return byOrder;

  const rows = await dbQuery<OrderHistoryDbRow>(
    `SELECT order_id,
            from_status::text AS from_status,
            to_status::text AS to_status,
            reason, actor, created_at
     FROM public.order_status_history
     WHERE order_id = ANY($1::uuid[])
     ORDER BY created_at ASC`,
    [orderIds]
  );

  for (const row of rows) {
    const list = byOrder.get(row.order_id) ?? [];
    list.push({
      fromStatus: row.from_status,
      toStatus: row.to_status,
      reason: row.reason,
      actor: row.actor,
      createdAt: row.created_at,
    });
    byOrder.set(row.order_id, list);
  }
  return byOrder;
}

export async function getOrdersSnapshot(): Promise<OrdersSnapshot> {
  const empty: OrdersSnapshot = {
    available: false,
    rows: [],
    total: 0,
    byStatus: [],
  };
  if (!hasDatabaseEnv()) return empty;

  try {
    const [recent, statuses] = await Promise.all([
      dbQuery<OrderJoinRow>(
        `SELECT o.id, o.reference, o.status::text AS status, o.subtotal_cop,
                o.created_at, o.paid_at, o.confirmed_at, o.preparing_at,
                o.shipped_at, o.delivered_at, o.cancelled_at, o.refunded_at,
                o.customer_email, o.customer_phone, o.customer_document,
                o.shipping_snapshot,
                o.coupon_code, o.discount_cop, o.merchandise_cop, o.free_shipping,
                o.shipping_cop, o.shipping_zone,
                COALESCE(SUM(oi.quantity), 0) AS item_count
         FROM public.orders o
         LEFT JOIN public.order_items oi ON oi.order_id = o.id
         GROUP BY o.id
         ORDER BY o.created_at DESC
         LIMIT $1`,
        [RECENT_LIMIT]
      ),
      dbQuery<{ status: string }>(`SELECT status::text AS status FROM public.orders`),
    ]);

    const orderIds = recent.map((row) => row.id);
    const [itemsByOrder, paymentsByOrder, historyByOrder] = await Promise.all([
      loadOrderItemsByOrderIds(orderIds),
      loadPaymentsByOrderIds(orderIds),
      loadStatusHistoryByOrderIds(orderIds),
    ]);

    const rows: OrderRow[] = recent.map((row) => {
      const shipping = parseShippingSnapshot(row.shipping_snapshot);
      const items = itemsByOrder.get(row.id) ?? [];
      const paymentRow = paymentsByOrder.get(row.id) ?? null;
      const customerName =
        [shipping.firstName, shipping.lastName].filter(Boolean).join(" ") ||
        asTrimmedString(row.customer_email) ||
        asTrimmedString(row.customer_phone) ||
        "Cliente";

      return {
        id: row.id,
        reference: row.reference,
        status: row.status,
        subtotalCop: row.subtotal_cop,
        itemCount: Number(row.item_count ?? 0),
        createdAt: row.created_at,
        paidAt: row.paid_at,
        confirmedAt: row.confirmed_at,
        preparingAt: row.preparing_at,
        shippedAt: row.shipped_at,
        deliveredAt: row.delivered_at,
        cancelledAt: row.cancelled_at,
        refundedAt: row.refunded_at,
        customerEmail: asTrimmedString(row.customer_email),
        customerPhone: asTrimmedString(row.customer_phone),
        customerDocument:
          asTrimmedString(row.customer_document)?.replace(/\D/g, "") ?? null,
        customerName,
        firstName: shipping.firstName,
        lastName: shipping.lastName,
        city: shipping.city,
        region: shipping.region,
        address: shipping.addressLine,
        address2: shipping.address2,
        notes: shipping.notes,
        payment: buildPaymentInfo(shipping.paymentMethod, paymentRow),
        items,
        statusHistory: historyByOrder.get(row.id) ?? [],
        couponCode: asTrimmedString(row.coupon_code),
        discountCop: Number(row.discount_cop ?? 0),
        merchandiseCop: Number(row.merchandise_cop ?? row.subtotal_cop),
        freeShipping: Boolean(row.free_shipping),
        shippingCop: Number(row.shipping_cop ?? 0),
        shippingZone:
          row.shipping_zone === "valle_aburra" || row.shipping_zone === "national"
            ? row.shipping_zone
            : null,
      };
    });

    const tally = new Map<string, number>();
    for (const { status } of statuses) {
      tally.set(status, (tally.get(status) ?? 0) + 1);
    }

    return {
      available: true,
      rows,
      total: statuses.length,
      byStatus: [...tally.entries()]
        .map(([status, count]) => ({ status, count }))
        .sort((a, b) => b.count - a.count),
    };
  } catch {
    return empty;
  }
}

const CUSTOMERS_ORDER_LIMIT = 2_000;

type CustomerOrderDbRow = {
  id: string;
  reference: string;
  status: string;
  subtotal_cop: number;
  created_at: string;
  paid_at: string | null;
  delivered_at: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  customer_document: string | null;
  user_id: string | null;
  shipping_snapshot: unknown;
  feedback_score: number | string | null;
};

type ShippingSnapshotShape = {
  firstName?: unknown;
  lastName?: unknown;
  city?: unknown;
  region?: unknown;
  address?: unknown;
  address2?: unknown;
  notes?: unknown;
  paymentMethod?: unknown;
};

function asTrimmedString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function paymentMethodLabel(method: DashboardPaymentMethod): string {
  if (method === "cod") return "Contraentrega";
  if (method === "wompi") return "Wompi";
  if (method === "manual") return "Transferencia bancaria";
  return "Sin especificar";
}

function parsePaymentMethod(raw: unknown): DashboardPaymentMethod {
  const value = asTrimmedString(raw)?.toLowerCase();
  if (value === "cod" || value === "wompi" || value === "manual") return value;
  return "unknown";
}

function buildPaymentInfo(
  methodRaw: unknown,
  payment: {
    status: string | null;
    provider: string | null;
    provider_transaction_id: string | null;
    approved_at: string | null;
    amount_cop: number | null;
    proof_url: string | null;
    proof_uploaded_at: string | null;
    proof_attempts?: number | null;
    proof_rejected_at?: string | null;
    proof_rejection_reason?: string | null;
    proof_duplicate_of?: string[] | null;
    bank_reference?: string | null;
    verified_amount_cop?: number | null;
    verified_by?: string | null;
  } | null
): OrderPaymentInfo {
  let method = parsePaymentMethod(methodRaw);
  if (method === "unknown" && payment?.provider === "manual") {
    method = "manual";
  }
  if (method === "unknown" && payment?.provider === "wompi") {
    method = "wompi";
  }
  return {
    method,
    methodLabel: paymentMethodLabel(method),
    providerStatus: payment?.status ?? null,
    providerTransactionId: payment?.provider_transaction_id ?? null,
    approvedAt: payment?.approved_at ?? null,
    amountCop:
      payment?.amount_cop === null || payment?.amount_cop === undefined
        ? null
        : Number(payment.amount_cop),
    proofUrl: payment?.proof_url ?? null,
    proofUploadedAt: payment?.proof_uploaded_at ?? null,
    provider: payment?.provider ?? null,
    proofAttempts: Number(payment?.proof_attempts ?? 0),
    proofRejectedAt: payment?.proof_rejected_at ?? null,
    proofRejectionReason: payment?.proof_rejection_reason ?? null,
    proofDuplicateOf: payment?.proof_duplicate_of ?? [],
    bankReference: payment?.bank_reference ?? null,
    verifiedAmountCop:
      payment?.verified_amount_cop === null ||
      payment?.verified_amount_cop === undefined
        ? null
        : Number(payment.verified_amount_cop),
    verifiedBy: payment?.verified_by ?? null,
  };
}

function parseShippingSnapshot(raw: unknown): {
  firstName: string | null;
  lastName: string | null;
  city: string | null;
  region: string | null;
  address: string | null;
  addressLine: string | null;
  address2: string | null;
  notes: string | null;
  paymentMethod: DashboardPaymentMethod;
} {
  const snap =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as ShippingSnapshotShape)
      : {};
  const firstName = asTrimmedString(snap.firstName);
  const lastName = asTrimmedString(snap.lastName);
  const addressLine = asTrimmedString(snap.address);
  const address2 = asTrimmedString(snap.address2);
  return {
    firstName,
    lastName,
    city: asTrimmedString(snap.city),
    region: asTrimmedString(snap.region),
    address: [addressLine, address2].filter(Boolean).join(", ") || null,
    addressLine,
    address2,
    notes: asTrimmedString(snap.notes),
    paymentMethod: parsePaymentMethod(snap.paymentMethod),
  };
}

function customerIdentityKey(
  document: string | null,
  email: string | null,
  phone: string | null
): string | null {
  const doc = document?.replace(/\D/g, "") ?? "";
  if (doc.length >= 6) return `doc:${doc}`;
  const normalizedEmail = email?.trim().toLowerCase() ?? "";
  if (normalizedEmail.includes("@")) return normalizedEmail;
  const normalizedPhone = phone?.replace(/\s+/g, "").trim() ?? "";
  if (normalizedPhone.length >= 7) return `tel:${normalizedPhone}`;
  return null;
}

/**
 * Clientes derivados de `orders` (no hay tabla CRM).
 * Prioriza documento (cédula); si falta, email; si falta, teléfono.
 */
export async function getCustomersSnapshot(): Promise<CustomersSnapshot> {
  const empty: CustomersSnapshot = {
    available: false,
    rows: [],
    totalCustomers: 0,
    totalOrders: 0,
    repeatCustomers: 0,
    totalRevenueCop: 0,
  };
  if (!hasDatabaseEnv()) return empty;

  try {
    const orderRows = await dbQuery<CustomerOrderDbRow>(
      `SELECT o.id, o.reference, o.status::text AS status, o.subtotal_cop,
              o.created_at, o.paid_at, o.delivered_at,
              o.customer_email, o.customer_phone, o.customer_document, o.user_id,
              o.shipping_snapshot, f.score AS feedback_score
       FROM public.orders o
       LEFT JOIN public.order_feedback f ON f.order_id = o.id
       ORDER BY o.created_at DESC
       LIMIT $1`,
      [CUSTOMERS_ORDER_LIMIT]
    );

    if (orderRows.length === 0) {
      return {
        available: true,
        rows: [],
        totalCustomers: 0,
        totalOrders: 0,
        repeatCustomers: 0,
        totalRevenueCop: 0,
      };
    }

    const orderIds = orderRows.map((row) => row.id);
    const [itemsByOrder, paymentsByOrder] = await Promise.all([
      loadOrderItemsByOrderIds(orderIds),
      loadPaymentsByOrderIds(orderIds),
    ]);

    type Acc = {
      id: string;
      document: string | null;
      email: string | null;
      phone: string | null;
      displayName: string;
      city: string | null;
      region: string | null;
      address: string | null;
      hasAccount: boolean;
      orders: CustomerOrderRow[];
    };

    const byCustomer = new Map<string, Acc>();

    for (const row of orderRows) {
      const document =
        asTrimmedString(row.customer_document)?.replace(/\D/g, "") ?? null;
      const email = asTrimmedString(row.customer_email)?.toLowerCase() ?? null;
      const phone = asTrimmedString(row.customer_phone);
      const key = customerIdentityKey(document, email, phone);
      if (!key) continue;

      const shipping = parseShippingSnapshot(row.shipping_snapshot);
      const name =
        [shipping.firstName, shipping.lastName].filter(Boolean).join(" ") ||
        email ||
        phone ||
        document ||
        "Cliente";

      const items = itemsByOrder.get(row.id) ?? [];
      const paymentRow = paymentsByOrder.get(row.id) ?? null;
      const order: CustomerOrderRow = {
        id: row.id,
        reference: row.reference,
        status: row.status,
        subtotalCop: row.subtotal_cop,
        itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
        createdAt: row.created_at,
        paidAt: row.paid_at,
        deliveredAt: row.delivered_at,
        feedbackScore:
          row.feedback_score === null || row.feedback_score === undefined
            ? null
            : Number(row.feedback_score),
        payment: buildPaymentInfo(shipping.paymentMethod, paymentRow),
        items,
      };

      const existing = byCustomer.get(key);
      if (!existing) {
        byCustomer.set(key, {
          id: key,
          document: document && document.length >= 6 ? document : null,
          email,
          phone,
          displayName: name,
          city: shipping.city,
          region: shipping.region,
          address: shipping.address,
          hasAccount: Boolean(row.user_id),
          orders: [order],
        });
        continue;
      }

      existing.orders.push(order);
      if (!existing.phone && phone) existing.phone = phone;
      if (!existing.email && email) existing.email = email;
      if (!existing.document && document && document.length >= 6) {
        existing.document = document;
      }
      if (!existing.hasAccount && row.user_id) existing.hasAccount = true;
    }

    const rows: CustomerRow[] = [...byCustomer.values()]
      .map((acc) => {
        const orderCount = acc.orders.length;
        const totalSpentCop = acc.orders.reduce(
          (sum, order) => sum + order.subtotalCop,
          0
        );
        const last = acc.orders[0]!;
        return {
          id: acc.id,
          document: acc.document,
          email: acc.email,
          phone: acc.phone,
          displayName: acc.displayName,
          city: acc.city,
          region: acc.region,
          address: acc.address,
          orderCount,
          totalSpentCop,
          lastOrderAt: last.createdAt,
          lastStatus: last.status,
          averageTicketCop:
            orderCount === 0 ? 0 : Math.round(totalSpentCop / orderCount),
          hasAccount: acc.hasAccount,
          orders: acc.orders,
        };
      })
      .sort(
        (a, b) =>
          new Date(b.lastOrderAt).getTime() - new Date(a.lastOrderAt).getTime()
      );

    const totalRevenueCop = rows.reduce((sum, row) => sum + row.totalSpentCop, 0);

    return {
      available: true,
      rows,
      totalCustomers: rows.length,
      totalOrders: orderRows.length,
      repeatCustomers: rows.filter((row) => row.orderCount >= 2).length,
      totalRevenueCop,
    };
  } catch {
    return empty;
  }
}

type SessionRow = {
  id: string;
  created_at: string;
  last_message_at: string | null;
  user_id: string | null;
};

export async function getConversationsSnapshot(): Promise<ConversationsSnapshot> {
  const empty: ConversationsSnapshot = {
    available: false,
    rows: [],
    totalSessions: 0,
    totalMessages: 0,
  };
  if (!hasDatabaseEnv()) return empty;

  try {
    const [recent, sessionCount, messageCount] = await Promise.all([
      dbQuery<SessionRow>(
        `SELECT id, created_at, last_message_at, user_id
         FROM public.chat_sessions
         ORDER BY created_at DESC
         LIMIT $1`,
        [RECENT_LIMIT]
      ),
      dbQueryOne<{ count: string }>(`SELECT count(*)::text AS count FROM public.chat_sessions`),
      dbQueryOne<{ count: string }>(`SELECT count(*)::text AS count FROM public.chat_messages`),
    ]);

    // Session ids, timestamps and counts: transcripts live on the conversation detail page.
    const rows: ConversationRow[] = recent.map((row) => ({
      id: row.id,
      createdAt: row.created_at,
      lastMessageAt: row.last_message_at,
      linkedToAccount: row.user_id !== null,
    }));

    return {
      available: true,
      rows,
      totalSessions: Number(sessionCount?.count ?? rows.length),
      totalMessages: Number(messageCount?.count ?? 0),
    };
  } catch {
    return empty;
  }
}

type AiUsageRow = {
  success: boolean;
  estimated_cost_usd: number | string | null;
};

export async function getAiUsageSnapshot(days = 7): Promise<AiUsageSnapshot> {
  const empty: AiUsageSnapshot = {
    available: false,
    calls: 0,
    failures: 0,
    estimatedCostUsd: 0,
  };
  if (!hasDatabaseEnv()) return empty;

  try {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    const rows = await dbQuery<AiUsageRow>(
      `SELECT success, estimated_cost_usd
       FROM public.ai_usage_events
       WHERE created_at >= $1`,
      [since]
    );

    return {
      available: true,
      calls: rows.length,
      failures: rows.filter((row) => !row.success).length,
      estimatedCostUsd: rows.reduce(
        (sum, row) => sum + Number(row.estimated_cost_usd ?? 0),
        0
      ),
    };
  } catch {
    return empty;
  }
}

type RoleRow = { user_id: string; role: string; created_at: string };
type ProfileRow = { id: string; email: string | null; display_name: string | null };

export async function getAccessSnapshot(): Promise<AccessSnapshot> {
  if (!hasDatabaseEnv()) return { available: false, rows: [] };

  try {
    const [roles, profiles] = await Promise.all([
      dbQuery<RoleRow>(`SELECT user_id, role, created_at FROM public.user_roles`),
      dbQuery<ProfileRow>(`SELECT id, email, display_name FROM public.profiles`),
    ]);

    const profileById = new Map<string, ProfileRow>();
    for (const profile of profiles) {
      profileById.set(profile.id, profile);
    }

    const grouped = new Map<string, { roles: string[]; createdAt: string }>();
    for (const row of roles) {
      const entry = grouped.get(row.user_id);
      if (entry) {
        entry.roles.push(row.role);
        if (row.created_at < entry.createdAt) entry.createdAt = row.created_at;
      } else {
        grouped.set(row.user_id, { roles: [row.role], createdAt: row.created_at });
      }
    }

    const rows: AccessRow[] = [...grouped.entries()].map(([userId, entry]) => {
      const profile = profileById.get(userId);
      return {
        userId,
        email: profile?.email ?? null,
        displayName: profile?.display_name ?? null,
        roles: parseRoles(entry.roles),
        createdAt: entry.createdAt,
      };
    });

    rows.sort((a, b) => (a.email ?? a.userId).localeCompare(b.email ?? b.userId, "es"));
    return { available: true, rows };
  } catch {
    return { available: false, rows: [] };
  }
}

const METRICS_TZ = "America/Bogota";
const PAID_ORDER_SQL = `status::text IN ('confirmed', 'preparing', 'shipped', 'delivered')`;

function bogotaDateString(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: METRICS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function shiftIsoDate(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function emptyMetrics(days: number, available = false): MetricsSnapshot {
  return {
    available,
    rangeDays: days,
    topProducts: [],
    topPages: [],
    insights: [],
    funnel: [],
    totals: {
      views: 0,
      pageViews: 0,
      sessions: 0,
      addToCarts: 0,
      ordersPaid: 0,
      revenueCop: 0,
      avgDwellMs: 0,
      avgPageDwellMs: 0,
      viewsDeltaPct: null,
      dwellDeltaPct: null,
      ordersDeltaPct: null,
    },
  };
}

function buildMetricInsights(
  days: number,
  topProducts: ProductEngagementRow[],
  topPages: PageEngagementRow[],
  totals: MetricsSnapshot["totals"]
): MetricInsight[] {
  const out: MetricInsight[] = [];

  if (totals.views === 0 && totals.pageViews === 0) {
    out.push({
      id: "no-traffic",
      tone: "neutral",
      title: "Sin tráfico con consentimiento",
      detail: `En estos ${days} días no hay vistas de ficha ni de pestaña. El recuento solo incluye visitas que aceptaron analítica.`,
    });
    return out;
  }

  const leader = topProducts[0];
  if (leader && totals.views > 0) {
    const share = Math.round((leader.views / totals.views) * 100);
    out.push({
      id: "top-product",
      tone: "neutral",
      title: `${leader.productName} concentra ${share}% de las vistas de ficha`,
      detail: `${leader.views.toLocaleString("es-CO")} aperturas · tiempo medio ${formatDwell(leader.avgDwellMs)}.`,
    });
  }

  const riser = [...topProducts]
    .filter(
      (row) =>
        row.views >= 8 &&
        row.viewsDeltaPct !== null &&
        row.viewsDeltaPct >= 25
    )
    .sort((a, b) => (b.viewsDeltaPct ?? 0) - (a.viewsDeltaPct ?? 0))[0];
  if (riser) {
    out.push({
      id: "rising",
      tone: "up",
      title: `${riser.productName} subió ${riser.viewsDeltaPct}%`,
      detail: `Comparado con los ${days} días anteriores. ${riser.views.toLocaleString("es-CO")} vistas ahora.`,
    });
  }

  const faller = [...topProducts]
    .filter(
      (row) =>
        row.views >= 8 &&
        row.viewsDeltaPct !== null &&
        row.viewsDeltaPct <= -25
    )
    .sort((a, b) => (a.viewsDeltaPct ?? 0) - (b.viewsDeltaPct ?? 0))[0];
  if (faller && out.length < 4) {
    out.push({
      id: "falling",
      tone: "down",
      title: `${faller.productName} bajó ${Math.abs(faller.viewsDeltaPct ?? 0)}%`,
      detail: `Menos aperturas que en los ${days} días anteriores. ${faller.views.toLocaleString("es-CO")} vistas ahora.`,
    });
  }

  const longest = [...topProducts]
    .filter((row) => row.views >= 5 && row.avgDwellMs >= 4000)
    .sort((a, b) => b.avgDwellMs - a.avgDwellMs)[0];
  if (longest && out.length < 4 && longest.productSlug !== leader?.productSlug) {
    out.push({
      id: "dwell-product",
      tone: "neutral",
      title: `En ${longest.productName} se quedan ${formatDwell(longest.avgDwellMs)}`,
      detail: "Tiempo medio con la ficha abierta, entre visitas que aceptaron analítica.",
    });
  }

  const topPage = topPages[0];
  if (topPage && out.length < 4) {
    out.push({
      id: "top-page",
      tone: "neutral",
      title: `${topPage.label} es la pestaña más vista`,
      detail: `${topPage.views.toLocaleString("es-CO")} visitas · tiempo medio ${formatDwell(topPage.avgDwellMs)}.`,
    });
  }

  if (totals.views > 0 && out.length < 4) {
    const conv = (totals.ordersPaid / totals.views) * 100;
    out.push({
      id: "conv",
      tone: totals.views >= 40 && conv < 1 ? "warn" : "neutral",
      title: `${totals.ordersPaid.toLocaleString("es-CO")} pedidos pagados de ${totals.views.toLocaleString("es-CO")} fichas`,
      detail: `Conversión ficha a pago: ${conv.toFixed(1)}%. Pedidos tomados de órdenes pagadas, no de un evento de analítica.`,
    });
  }

  return out.slice(0, 4);
}

type ProductAggRow = {
  product_slug: string;
  views: number;
  unique_sessions: number;
  avg_dwell_ms: number;
  add_to_carts: number;
};

type PageAggRow = {
  path: string;
  views: number;
  unique_sessions: number;
  avg_dwell_ms: number;
};

type DayAggRow = {
  day: string;
  product_views: number;
  page_views: number;
  unique_sessions: number;
  add_to_carts: number;
  checkout_starts: number;
  avg_dwell_ms: number;
  avg_page_dwell_ms: number;
};

type TotalsAggRow = {
  views: number;
  page_views: number;
  sessions: number;
  add_to_carts: number;
  avg_dwell_ms: number;
  avg_page_dwell_ms: number;
};

type OrderDayRow = {
  day: string;
  orders_paid: number;
  revenue_cop: number | string;
};

type SaleAggRow = {
  product_slug: string;
  units_sold: number;
  revenue_cop: number | string;
};

/**
 * Live ops snapshot from bronze `analytics_events` plus paid `orders`.
 * Gold ETL is not the source of truth here: it lags and mixed page/product views.
 */
export async function getMetricsSnapshot(days = 14): Promise<MetricsSnapshot> {
  const empty = emptyMetrics(days, false);
  if (!hasDatabaseEnv()) return empty;

  const todayIso = bogotaDateString();
  const sinceIso = shiftIsoDate(todayIso, -(days - 1));
  const priorIso = shiftIsoDate(sinceIso, -days);

  try {
    const [
      productRows,
      priorProductRows,
      pageRows,
      priorPageRows,
      dayRows,
      currentTotals,
      priorTotals,
      orderDays,
      priorOrders,
      saleRows,
    ] = await Promise.all([
      dbQuery<ProductAggRow>(
        `SELECT
            coalesce(product_slug, '') AS product_slug,
            count(*) FILTER (WHERE kind = 'product_view')::int AS views,
            count(DISTINCT session_key) FILTER (WHERE kind = 'product_view')::int AS unique_sessions,
            coalesce(
              avg(dwell_ms) FILTER (WHERE kind = 'product_dwell' AND dwell_ms > 0),
              0
            )::int AS avg_dwell_ms,
            count(*) FILTER (WHERE kind = 'add_to_cart')::int AS add_to_carts
         FROM public.analytics_events
         WHERE occurred_at >= ($1::date AT TIME ZONE 'America/Bogota')
           AND occurred_at < (($2::date + 1) AT TIME ZONE 'America/Bogota')
           AND product_slug IS NOT NULL
           AND product_slug <> ''
         GROUP BY 1
         HAVING count(*) FILTER (WHERE kind = 'product_view') > 0
         ORDER BY views DESC
         LIMIT 25`,
        [sinceIso, todayIso]
      ),
      dbQuery<{ product_slug: string; views: number }>(
        `SELECT
            coalesce(product_slug, '') AS product_slug,
            count(*) FILTER (WHERE kind = 'product_view')::int AS views
         FROM public.analytics_events
         WHERE occurred_at >= ($1::date AT TIME ZONE 'America/Bogota')
           AND occurred_at < ($2::date AT TIME ZONE 'America/Bogota')
           AND product_slug IS NOT NULL
           AND product_slug <> ''
         GROUP BY 1`,
        [priorIso, sinceIso]
      ),
      dbQuery<PageAggRow>(
        `SELECT
            coalesce(path, '/') AS path,
            count(*) FILTER (WHERE kind = 'page_view')::int AS views,
            count(DISTINCT session_key) FILTER (WHERE kind = 'page_view')::int AS unique_sessions,
            coalesce(
              avg(dwell_ms) FILTER (WHERE kind = 'page_dwell' AND dwell_ms > 0),
              0
            )::int AS avg_dwell_ms
         FROM public.analytics_events
         WHERE occurred_at >= ($1::date AT TIME ZONE 'America/Bogota')
           AND occurred_at < (($2::date + 1) AT TIME ZONE 'America/Bogota')
           AND path IS NOT NULL
           AND path <> ''
           AND path NOT LIKE '/product/%'
           AND path NOT LIKE '/dashboard%'
           AND path NOT LIKE '/api/%'
         GROUP BY 1
         HAVING count(*) FILTER (WHERE kind = 'page_view') > 0
         ORDER BY views DESC
         LIMIT 12`,
        [sinceIso, todayIso]
      ),
      dbQuery<{ path: string; views: number }>(
        `SELECT
            coalesce(path, '/') AS path,
            count(*) FILTER (WHERE kind = 'page_view')::int AS views
         FROM public.analytics_events
         WHERE occurred_at >= ($1::date AT TIME ZONE 'America/Bogota')
           AND occurred_at < ($2::date AT TIME ZONE 'America/Bogota')
           AND path IS NOT NULL
           AND path <> ''
           AND path NOT LIKE '/product/%'
           AND path NOT LIKE '/dashboard%'
           AND path NOT LIKE '/api/%'
         GROUP BY 1`,
        [priorIso, sinceIso]
      ),
      dbQuery<DayAggRow>(
        `SELECT
            (occurred_at AT TIME ZONE 'America/Bogota')::date::text AS day,
            count(*) FILTER (WHERE kind = 'product_view')::int AS product_views,
            count(*) FILTER (WHERE kind = 'page_view')::int AS page_views,
            count(DISTINCT session_key)::int AS unique_sessions,
            count(*) FILTER (WHERE kind = 'add_to_cart')::int AS add_to_carts,
            count(*) FILTER (WHERE kind = 'checkout_start')::int AS checkout_starts,
            coalesce(
              avg(dwell_ms) FILTER (WHERE kind = 'product_dwell' AND dwell_ms > 0),
              0
            )::int AS avg_dwell_ms,
            coalesce(
              avg(dwell_ms) FILTER (WHERE kind = 'page_dwell' AND dwell_ms > 0),
              0
            )::int AS avg_page_dwell_ms
         FROM public.analytics_events
         WHERE occurred_at >= ($1::date AT TIME ZONE 'America/Bogota')
           AND occurred_at < (($2::date + 1) AT TIME ZONE 'America/Bogota')
         GROUP BY 1
         ORDER BY 1 ASC`,
        [sinceIso, todayIso]
      ),
      dbQueryOne<TotalsAggRow>(
        `SELECT
            count(*) FILTER (WHERE kind = 'product_view')::int AS views,
            count(*) FILTER (WHERE kind = 'page_view')::int AS page_views,
            count(DISTINCT session_key)::int AS sessions,
            count(*) FILTER (WHERE kind = 'add_to_cart')::int AS add_to_carts,
            coalesce(
              avg(dwell_ms) FILTER (WHERE kind = 'product_dwell' AND dwell_ms > 0),
              0
            )::int AS avg_dwell_ms,
            coalesce(
              avg(dwell_ms) FILTER (WHERE kind = 'page_dwell' AND dwell_ms > 0),
              0
            )::int AS avg_page_dwell_ms
         FROM public.analytics_events
         WHERE occurred_at >= ($1::date AT TIME ZONE 'America/Bogota')
           AND occurred_at < (($2::date + 1) AT TIME ZONE 'America/Bogota')`,
        [sinceIso, todayIso]
      ),
      dbQueryOne<{ views: number; avg_dwell_ms: number; orders_paid?: number }>(
        `SELECT
            count(*) FILTER (WHERE kind = 'product_view')::int AS views,
            coalesce(
              avg(dwell_ms) FILTER (WHERE kind = 'product_dwell' AND dwell_ms > 0),
              0
            )::int AS avg_dwell_ms
         FROM public.analytics_events
         WHERE occurred_at >= ($1::date AT TIME ZONE 'America/Bogota')
           AND occurred_at < ($2::date AT TIME ZONE 'America/Bogota')`,
        [priorIso, sinceIso]
      ),
      dbQuery<OrderDayRow>(
        `SELECT
            (coalesce(paid_at, confirmed_at, created_at) AT TIME ZONE 'America/Bogota')::date::text AS day,
            count(*)::int AS orders_paid,
            coalesce(sum(subtotal_cop), 0)::bigint AS revenue_cop
         FROM public.orders
         WHERE ${PAID_ORDER_SQL}
           AND coalesce(paid_at, confirmed_at, created_at) >= ($1::date AT TIME ZONE 'America/Bogota')
           AND coalesce(paid_at, confirmed_at, created_at) < (($2::date + 1) AT TIME ZONE 'America/Bogota')
         GROUP BY 1`,
        [sinceIso, todayIso]
      ),
      dbQueryOne<{ orders_paid: number; revenue_cop: number | string }>(
        `SELECT
            count(*)::int AS orders_paid,
            coalesce(sum(subtotal_cop), 0)::bigint AS revenue_cop
         FROM public.orders
         WHERE ${PAID_ORDER_SQL}
           AND coalesce(paid_at, confirmed_at, created_at) >= ($1::date AT TIME ZONE 'America/Bogota')
           AND coalesce(paid_at, confirmed_at, created_at) < ($2::date AT TIME ZONE 'America/Bogota')`,
        [priorIso, sinceIso]
      ),
      dbQuery<SaleAggRow>(
        `SELECT
            oi.product_slug,
            coalesce(sum(oi.quantity), 0)::int AS units_sold,
            coalesce(sum(oi.unit_price_cop * oi.quantity), 0)::bigint AS revenue_cop
         FROM public.order_items oi
         JOIN public.orders o ON o.id = oi.order_id
         WHERE ${PAID_ORDER_SQL.replace("status::text", "o.status::text")}
           AND coalesce(o.paid_at, o.confirmed_at, o.created_at) >= ($1::date AT TIME ZONE 'America/Bogota')
           AND coalesce(o.paid_at, o.confirmed_at, o.created_at) < (($2::date + 1) AT TIME ZONE 'America/Bogota')
         GROUP BY 1`,
        [sinceIso, todayIso]
      ),
    ]);

    const slugs = productRows.map((row) => row.product_slug);
    const names =
      slugs.length > 0
        ? await dbQuery<{ slug: string; name: string }>(
            `SELECT slug, name FROM public.products WHERE slug = ANY($1::text[])`,
            [slugs]
          )
        : [];
    const nameBySlug = new Map(names.map((row) => [row.slug, row.name]));
    const priorViewsBySlug = new Map(
      priorProductRows.map((row) => [row.product_slug, Number(row.views ?? 0)])
    );
    const priorViewsByPath = new Map(
      priorPageRows.map((row) => [row.path, Number(row.views ?? 0)])
    );
    const salesBySlug = new Map(
      saleRows.map((row) => [
        row.product_slug,
        {
          unitsSold: Number(row.units_sold ?? 0),
          revenueCop: Number(row.revenue_cop ?? 0),
        },
      ])
    );

    const topProducts: ProductEngagementRow[] = productRows.map((row) => {
      const sales = salesBySlug.get(row.product_slug);
      return {
        productSlug: row.product_slug,
        productName:
          nameBySlug.get(row.product_slug) ?? humanizeSlug(row.product_slug),
        views: Number(row.views ?? 0),
        uniqueSessions: Number(row.unique_sessions ?? 0),
        avgDwellMs: Number(row.avg_dwell_ms ?? 0),
        addToCarts: Number(row.add_to_carts ?? 0),
        unitsSold: sales?.unitsSold ?? 0,
        revenueCop: sales?.revenueCop ?? 0,
        viewsDeltaPct: pctChange(
          Number(row.views ?? 0),
          priorViewsBySlug.get(row.product_slug) ?? 0
        ),
      };
    });

    const topPages: PageEngagementRow[] = pageRows.map((row) => ({
      path: row.path,
      label: labelForStorePath(row.path),
      views: Number(row.views ?? 0),
      uniqueSessions: Number(row.unique_sessions ?? 0),
      avgDwellMs: Number(row.avg_dwell_ms ?? 0),
      viewsDeltaPct: pctChange(
        Number(row.views ?? 0),
        priorViewsByPath.get(row.path) ?? 0
      ),
    }));

    const byDay = new Map<string, FunnelDayRow>();
    for (const row of dayRows) {
      const day = String(row.day).slice(0, 10);
      byDay.set(day, {
        day,
        productViews: Number(row.product_views ?? 0),
        pageViews: Number(row.page_views ?? 0),
        uniqueSessions: Number(row.unique_sessions ?? 0),
        addToCarts: Number(row.add_to_carts ?? 0),
        checkoutStarts: Number(row.checkout_starts ?? 0),
        ordersPaid: 0,
        revenueCop: 0,
        avgDwellMs: Number(row.avg_dwell_ms ?? 0),
        avgPageDwellMs: Number(row.avg_page_dwell_ms ?? 0),
      });
    }
    for (const row of orderDays) {
      const day = String(row.day).slice(0, 10);
      const prev =
        byDay.get(day) ??
        ({
          day,
          productViews: 0,
          pageViews: 0,
          uniqueSessions: 0,
          addToCarts: 0,
          checkoutStarts: 0,
          ordersPaid: 0,
          revenueCop: 0,
          avgDwellMs: 0,
          avgPageDwellMs: 0,
        } satisfies FunnelDayRow);
      prev.ordersPaid = Number(row.orders_paid ?? 0);
      prev.revenueCop = Number(row.revenue_cop ?? 0);
      byDay.set(day, prev);
    }

    const funnel: FunnelDayRow[] = [];
    for (let cursor = sinceIso; cursor <= todayIso; cursor = shiftIsoDate(cursor, 1)) {
      const hit = byDay.get(cursor);
      funnel.push(
        hit ?? {
          day: cursor,
          productViews: 0,
          pageViews: 0,
          uniqueSessions: 0,
          addToCarts: 0,
          checkoutStarts: 0,
          ordersPaid: 0,
          revenueCop: 0,
          avgDwellMs: 0,
          avgPageDwellMs: 0,
        }
      );
    }

    const ordersPaid = funnel.reduce((sum, row) => sum + row.ordersPaid, 0);
    const revenueCop = funnel.reduce((sum, row) => sum + row.revenueCop, 0);
    const totals: MetricsSnapshot["totals"] = {
      views: Number(currentTotals?.views ?? 0),
      pageViews: Number(currentTotals?.page_views ?? 0),
      sessions: Number(currentTotals?.sessions ?? 0),
      addToCarts: Number(currentTotals?.add_to_carts ?? 0),
      ordersPaid,
      revenueCop,
      avgDwellMs: Number(currentTotals?.avg_dwell_ms ?? 0),
      avgPageDwellMs: Number(currentTotals?.avg_page_dwell_ms ?? 0),
      viewsDeltaPct: pctChange(
        Number(currentTotals?.views ?? 0),
        Number(priorTotals?.views ?? 0)
      ),
      dwellDeltaPct: pctChange(
        Number(currentTotals?.avg_dwell_ms ?? 0),
        Number(priorTotals?.avg_dwell_ms ?? 0)
      ),
      ordersDeltaPct: pctChange(
        ordersPaid,
        Number(priorOrders?.orders_paid ?? 0)
      ),
    };

    return {
      available: true,
      rangeDays: days,
      topProducts,
      topPages,
      insights: buildMetricInsights(days, topProducts, topPages, totals),
      funnel,
      totals,
    };
  } catch {
    return empty;
  }
}
