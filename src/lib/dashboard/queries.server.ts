import "server-only";
import { getCatalogRepository } from "@/lib/catalog";
import { getSupabaseAdmin } from "@/lib/db/client.server";
import { getCatalogProvider, hasSupabaseAdminEnv } from "@/lib/env.server";
import { parseRoles, type AppRole } from "@/lib/auth/permissions";

/**
 * Read models for the admin surface.
 *
 * Catalog data always comes from `CatalogRepository`, so the panel shows the
 * same source of truth as the storefront (seed or Supabase). Operational data
 * lives only in Supabase; when it is not configured every snapshot reports
 * `available: false` and the UI renders an empty state instead of inventing
 * numbers.
 *
 * Rows are shaped as DTOs on purpose: chat transcripts and customer contact
 * details are deliberately not projected into the dashboard.
 */

const LOW_STOCK_THRESHOLD = 5;
const RECENT_LIMIT = 20;

export interface CatalogOverview {
  provider: "seed" | "supabase";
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
  priceCop: number;
  variant: string;
  certainty: string;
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
  const products = await getCatalogRepository().listProducts();
  return products
    .map((product) => ({
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      category: product.category,
      priceCop: product.price,
      variant: product.variant,
      certainty: product.certainty,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

type InventoryJoinRow = {
  on_hand: number;
  reserved: number;
  updated_at: string | null;
  products: { slug: string; name: string; category: string; status: string } | null;
};

export async function getInventorySnapshot(): Promise<InventorySnapshot> {
  const empty: InventorySnapshot = {
    available: false,
    threshold: LOW_STOCK_THRESHOLD,
    rows: [],
    lowStock: [],
  };
  if (!hasSupabaseAdminEnv()) return empty;

  try {
    const { data, error } = await getSupabaseAdmin()
      .from("inventory_levels")
      .select("on_hand, reserved, updated_at, products(slug, name, category, status)")
      .order("on_hand", { ascending: true });
    if (error) throw error;

    const rows: InventoryRow[] = ((data ?? []) as unknown as InventoryJoinRow[])
      .filter((row) => row.products !== null)
      .map((row) => {
        const product = row.products!;
        return {
          slug: product.slug,
          name: product.name,
          category: product.category,
          onHand: row.on_hand,
          reserved: row.reserved,
          available: Math.max(0, row.on_hand - row.reserved),
          updatedAt: row.updated_at,
        };
      });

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
  reference: string;
  status: string;
  subtotal_cop: number;
  created_at: string;
  order_items: Array<{ quantity: number }> | null;
};

export async function getOrdersSnapshot(): Promise<OrdersSnapshot> {
  const empty: OrdersSnapshot = {
    available: false,
    rows: [],
    total: 0,
    byStatus: [],
  };
  if (!hasSupabaseAdminEnv()) return empty;

  try {
    const admin = getSupabaseAdmin();
    const [recent, counted] = await Promise.all([
      admin
        .from("orders")
        .select("reference, status, subtotal_cop, created_at, order_items(quantity)")
        .order("created_at", { ascending: false })
        .limit(RECENT_LIMIT),
      admin.from("orders").select("status"),
    ]);

    if (recent.error) throw recent.error;
    if (counted.error) throw counted.error;

    const rows: OrderRow[] = ((recent.data ?? []) as unknown as OrderJoinRow[]).map(
      (row) => ({
        reference: row.reference,
        status: row.status,
        subtotalCop: row.subtotal_cop,
        itemCount: (row.order_items ?? []).reduce(
          (sum, item) => sum + (item.quantity ?? 0),
          0
        ),
        createdAt: row.created_at,
      })
    );

    const statuses = ((counted.data ?? []) as unknown as Array<{ status: string }>).map(
      (row) => row.status
    );
    const tally = new Map<string, number>();
    for (const status of statuses) {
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
  if (!hasSupabaseAdminEnv()) return empty;

  try {
    const admin = getSupabaseAdmin();
    const [recent, sessionCount, messageCount] = await Promise.all([
      admin
        .from("chat_sessions")
        .select("id, created_at, last_message_at, user_id")
        .order("created_at", { ascending: false })
        .limit(RECENT_LIMIT),
      admin.from("chat_sessions").select("id", { count: "exact", head: true }),
      admin.from("chat_messages").select("id", { count: "exact", head: true }),
    ]);

    if (recent.error) throw recent.error;

    // Session ids and timestamps only: transcripts never reach the admin UI.
    const rows: ConversationRow[] = ((recent.data ?? []) as unknown as SessionRow[]).map(
      (row) => ({
        id: row.id,
        createdAt: row.created_at,
        lastMessageAt: row.last_message_at,
        linkedToAccount: row.user_id !== null,
      })
    );

    return {
      available: true,
      rows,
      totalSessions: sessionCount.count ?? rows.length,
      totalMessages: messageCount.count ?? 0,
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
  if (!hasSupabaseAdminEnv()) return empty;

  try {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await getSupabaseAdmin()
      .from("ai_usage_events")
      .select("success, estimated_cost_usd")
      .gte("created_at", since);
    if (error) throw error;

    const rows = (data ?? []) as unknown as AiUsageRow[];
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
  if (!hasSupabaseAdminEnv()) return { available: false, rows: [] };

  try {
    const admin = getSupabaseAdmin();
    const [roles, profiles] = await Promise.all([
      admin.from("user_roles").select("user_id, role, created_at"),
      admin.from("profiles").select("id, email, display_name"),
    ]);
    if (roles.error) throw roles.error;
    if (profiles.error) throw profiles.error;

    const profileById = new Map<string, ProfileRow>();
    for (const profile of (profiles.data ?? []) as unknown as ProfileRow[]) {
      profileById.set(profile.id, profile);
    }

    const grouped = new Map<string, { roles: string[]; createdAt: string }>();
    for (const row of (roles.data ?? []) as unknown as RoleRow[]) {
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
