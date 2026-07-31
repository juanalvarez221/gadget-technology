import { NextResponse } from "next/server";
import { checkPermission } from "@/lib/auth/authorize.server";
import { listInventoryTemplateRows } from "@/modules/admin/inventory/InventoryImport.server";
import {
  buildInventoryCsvTemplate,
  buildInventoryExcelTemplate,
} from "@/modules/admin/inventory/inventoryImportParse.server";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/inventory/template?format=csv|xlsx&filled=1
 * AuthZ: inventory:write (templates are for editors).
 */
export async function GET(request: Request) {
  const auth = await checkPermission("inventory:write");
  if (!auth.ok) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const format = (url.searchParams.get("format") ?? "csv").toLowerCase();
  const filled = url.searchParams.get("filled") === "1";

  const rows = filled ? await listInventoryTemplateRows() : [];

  if (format === "xlsx") {
    const buffer = await buildInventoryExcelTemplate(
      rows.map((r) => ({
        slug: r.slug,
        sku: r.sku,
        name: r.name,
        onHand: r.onHand,
      }))
    );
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

  const csv = buildInventoryCsvTemplate(
    rows.map((r) => ({ slug: r.slug, sku: r.sku, onHand: r.onHand }))
  );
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
