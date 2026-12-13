import { NextResponse } from "next/server";
import { checkPermission } from "@/lib/auth/authorize.server";
import { listInventoryTemplateRows } from "@/modules/admin/inventory/InventoryImport.server";
import {
  buildInventoryCsvTemplate,
  buildInventoryExcelTemplate,
  buildInventoryJsonTemplate,
  buildInventoryTsvTemplate,
} from "@/modules/admin/inventory/inventoryImportParse.server";

export const dynamic = "force-dynamic";

const FORMATS = new Set(["csv", "tsv", "xlsx", "json"]);

/**
 * GET /api/admin/inventory/template?format=csv|tsv|xlsx|json&filled=1
 * AuthZ: inventory:write (templates / exports are for editors).
 */
export async function GET(request: Request) {
  const auth = await checkPermission("inventory:write");
  if (!auth.ok) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const format = (url.searchParams.get("format") ?? "csv").toLowerCase();
  const filled = url.searchParams.get("filled") === "1";

  if (!FORMATS.has(format)) {
    return NextResponse.json(
      { error: "format_unsupported", message: "Usá csv, tsv, xlsx o json." },
      { status: 400 }
    );
  }

  const rows = filled ? await listInventoryTemplateRows() : [];
  const mapped = rows.map((r) => ({
    slug: r.slug,
    sku: r.sku,
    name: r.name,
    onHand: r.onHand,
  }));

  if (format === "xlsx") {
    const buffer = await buildInventoryExcelTemplate(mapped);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="inventario-gadget.xlsx"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (format === "json") {
    const body = buildInventoryJsonTemplate(mapped);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="inventario-gadget.json"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (format === "tsv") {
    const body = buildInventoryTsvTemplate(mapped);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "text/tab-separated-values; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="inventario-gadget.tsv"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const csv = buildInventoryCsvTemplate(mapped);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="inventario-gadget.csv"',
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
