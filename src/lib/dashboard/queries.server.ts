import "server-only";
import { getCatalogRepository } from "@/lib/catalog";
import { dbQuery, dbQueryOne } from "@/lib/db/pool.server";
import { getCatalogProvider, hasDatabaseEnv } from "@/lib/env.server";
import { parseRoles, type AppRole } from "@/lib/auth/permissions";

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
const RECENT_LIMIT = 20;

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
  name: string;
  brand: string;
  category: string;
  condition: "new" | "refurbished";
  priceCop: number;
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

export interface OrderRow {
  id: string;
  reference: string;
  status: string;
  subtotalCop: number;
  itemCount: number;
  createdAt: string;
}

export interface OrdersSnapshot {
  available: boolean;
  rows: OrderRow[];
  total: number;
  byStatus: Array<{ status: string; count: number }>;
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
  views: number;
  uniqueSessions: number;
  avgDwellMs: number;
  addToCarts: number;
  unitsSold: number;
  revenueCop: number;
}

export interface FunnelDayRow {
  day: string;
  productViews: number;
  uniqueSessions: number;
  addToCarts: number;
  checkoutStarts: number;
  ordersPaid: number;
  revenueCop: number;
  avgDwellMs: number;
}

export interface MetricsSnapshot {
  available: boolean;
  rangeDays: number;
  topProducts: ProductEngagementRow[];
  funnel: FunnelDayRow[];
  totals: {
    views: number;
    sessions: number;
    addToCarts: number;
    ordersPaid: number;
    revenueCop: number;
    avgDwellMs: number;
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
  return products
    .map((product) => ({
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      category: categoryName.get(product.category) ?? product.category,
      condition: product.condition ?? "new",
      priceCop: product.price,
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
              COUNT(p.id) AS product_count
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

type OrderJoinRow = {
  id: string;
  reference: string;
  status: string;
  subtotal_cop: number;
  created_at: string;
  item_count: number | string;
};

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
        `SELECT o.id, o.reference, o.status, o.subtotal_cop, o.created_at,
                COALESCE(SUM(oi.quantity), 0) AS item_count
         FROM public.orders o
         LEFT JOIN public.order_items oi ON oi.order_id = o.id
         GROUP BY o.id
         ORDER BY o.created_at DESC
         LIMIT $1`,
        [RECENT_LIMIT]
      ),
      dbQuery<{ status: string }>(`SELECT status FROM public.orders`),
    ]);

    const rows: OrderRow[] = recent.map((row) => ({
      id: row.id,
      reference: row.reference,
      status: row.status,
      subtotalCop: row.subtotal_cop,
      itemCount: Number(row.item_count ?? 0),
      createdAt: row.created_at,
    }));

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

    // Session ids and timestamps only: transcripts never reach the admin UI.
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

type EngagementDbRow = {
  product_slug: string;
  views: number;
  unique_sessions: number;
  avg_dwell_ms: number;
  add_to_carts: number;
  units_sold: number;
  revenue_cop: number | string;
};

type FunnelDbRow = {
  day: string;
  product_views: number;
  unique_sessions: number;
  add_to_carts: number;
  checkout_starts: number;
  orders_paid: number;
  revenue_cop: number | string;
  avg_dwell_ms: number;
};

/** Gold-layer metrics from ETL (`product_engagement_daily` + `site_funnel_daily`). */
export async function getMetricsSnapshot(days = 14): Promise<MetricsSnapshot> {
  const empty: MetricsSnapshot = {
    available: false,
    rangeDays: days,
    topProducts: [],
    funnel: [],
    totals: {
      views: 0,
      sessions: 0,
      addToCarts: 0,
      ordersPaid: 0,
      revenueCop: 0,
      avgDwellMs: 0,
    },
  };
  if (!hasDatabaseEnv()) return empty;

  try {
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - (days - 1));
    const sinceDay = since.toISOString().slice(0, 10);

    const [engagement, funnel] = await Promise.all([
      dbQuery<EngagementDbRow>(
        `SELECT product_slug, views, unique_sessions, avg_dwell_ms, add_to_carts, units_sold, revenue_cop
         FROM public.product_engagement_daily
         WHERE day >= $1
         ORDER BY views DESC
         LIMIT 500`,
        [sinceDay]
      ),
      dbQuery<FunnelDbRow>(
        `SELECT day, product_views, unique_sessions, add_to_carts, checkout_starts, orders_paid, revenue_cop, avg_dwell_ms
         FROM public.site_funnel_daily
         WHERE day >= $1
         ORDER BY day ASC`,
        [sinceDay]
      ),
    ]);

    const rolled = new Map<string, ProductEngagementRow>();
    for (const row of engagement) {
      const prev = rolled.get(row.product_slug);
      const next: ProductEngagementRow = {
        productSlug: row.product_slug,
        views: (prev?.views ?? 0) + Number(row.views ?? 0),
        uniqueSessions:
          (prev?.uniqueSessions ?? 0) + Number(row.unique_sessions ?? 0),
        avgDwellMs: 0,
        addToCarts: (prev?.addToCarts ?? 0) + Number(row.add_to_carts ?? 0),
        unitsSold: (prev?.unitsSold ?? 0) + Number(row.units_sold ?? 0),
        revenueCop: (prev?.revenueCop ?? 0) + Number(row.revenue_cop ?? 0),
      };
      const weighted =
        (prev?.avgDwellMs ?? 0) * (prev?.views ?? 0) +
        Number(row.avg_dwell_ms ?? 0) * Number(row.views ?? 0);
      next.avgDwellMs =
        next.views > 0 ? Math.round(weighted / next.views) : Number(row.avg_dwell_ms ?? 0);
      rolled.set(row.product_slug, next);
    }

    const topProducts = [...rolled.values()]
      .sort((a, b) => b.views - a.views || b.revenueCop - a.revenueCop)
      .slice(0, 20);

    const funnelRows: FunnelDayRow[] = funnel.map((row) => ({
      day: String(row.day).slice(0, 10),
      productViews: Number(row.product_views ?? 0),
      uniqueSessions: Number(row.unique_sessions ?? 0),
      addToCarts: Number(row.add_to_carts ?? 0),
      checkoutStarts: Number(row.checkout_starts ?? 0),
      ordersPaid: Number(row.orders_paid ?? 0),
      revenueCop: Number(row.revenue_cop ?? 0),
      avgDwellMs: Number(row.avg_dwell_ms ?? 0),
    }));

    const totals = funnelRows.reduce(
      (acc, row) => ({
        views: acc.views + row.productViews,
        sessions: acc.sessions + row.uniqueSessions,
        addToCarts: acc.addToCarts + row.addToCarts,
        ordersPaid: acc.ordersPaid + row.ordersPaid,
        revenueCop: acc.revenueCop + row.revenueCop,
        avgDwellMs: acc.avgDwellMs + row.avgDwellMs * row.productViews,
      }),
      {
        views: 0,
        sessions: 0,
        addToCarts: 0,
        ordersPaid: 0,
        revenueCop: 0,
        avgDwellMs: 0,
      }
    );

    return {
      available: true,
      rangeDays: days,
      topProducts,
      funnel: funnelRows,
      totals: {
        ...totals,
        avgDwellMs:
          totals.views > 0 ? Math.round(totals.avgDwellMs / totals.views) : 0,
      },
    };
  } catch {
    return empty;
  }
}
