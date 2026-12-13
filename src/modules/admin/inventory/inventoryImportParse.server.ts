import "server-only";
import ExcelJS from "exceljs";
import {
  INVENTORY_IMPORT_LIMITS,
  parseInventoryDelimited,
  parseInventoryJson,
  sanitizeImportCell,
  type InventoryImportMode,
  type InventoryImportRawRow,
} from "@/modules/admin/inventory/inventoryMath";

export type InventoryImportFormat = "csv" | "tsv" | "xlsx" | "json";

const XLSX_MAGIC = [0x50, 0x4b]; // PK zip

function looksLikeZip(buffer: Buffer): boolean {
  return (
    buffer.length >= 2 &&
    buffer[0] === XLSX_MAGIC[0] &&
    buffer[1] === XLSX_MAGIC[1]
  );
}

function sheetToDelimited(worksheet: ExcelJS.Worksheet): string {
  const lines: string[] = [];
  worksheet.eachRow({ includeEmpty: false }, (row) => {
    const values: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      while (values.length < colNumber - 1) values.push("");
      const raw =
        cell.value &&
        typeof cell.value === "object" &&
        "text" in (cell.value as object)
          ? String((cell.value as { text: string }).text)
          : cell.value &&
              typeof cell.value === "object" &&
              "result" in (cell.value as object)
            ? String((cell.value as { result: unknown }).result ?? "")
            : cell.value;
      values.push(sanitizeImportCell(raw));
    });
    // Skip empty trailing
    while (values.length && values[values.length - 1] === "") values.pop();
    if (values.length) lines.push(values.map(escapeCsv).join(","));
  });
  return lines.join("\n");
}

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export async function parseInventoryExcelBuffer(
  buffer: Buffer,
  defaultMode: InventoryImportMode = "set"
): Promise<InventoryImportRawRow[]> {
  if (!looksLikeZip(buffer)) {
    throw new Error("El archivo Excel no es un .xlsx válido.");
  }
  const workbook = new ExcelJS.Workbook();
  // exceljs typings accept Buffer | ArrayBuffer | stream
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  const sheet =
    workbook.getWorksheet("Inventario") ??
    workbook.getWorksheet(1) ??
    workbook.worksheets[0];
  if (!sheet) return [];
  const csv = sheetToDelimited(sheet);
  return parseInventoryDelimited(csv, defaultMode);
}

export function detectImportFormat(
  filename: string,
  mime: string
): InventoryImportFormat | null {
  const name = filename.toLowerCase();
  const type = mime.toLowerCase();
  if (name.endsWith(".xlsx") || type.includes("spreadsheetml")) return "xlsx";
  if (name.endsWith(".csv") || type === "text/csv" || type === "application/csv")
    return "csv";
  if (name.endsWith(".tsv") || type === "text/tab-separated-values") return "tsv";
  if (name.endsWith(".json") || type === "application/json" || type === "text/json")
    return "json";
  if (type === "text/plain") {
    if (name.endsWith(".tsv")) return "tsv";
    if (name.endsWith(".json")) return "json";
    return "csv";
  }
  return null;
}

export async function parseInventorySource(input: {
  text?: string;
  file?: { buffer: Buffer; filename: string; mime: string };
  defaultMode?: InventoryImportMode;
}): Promise<{
  format: InventoryImportFormat;
  rows: InventoryImportRawRow[];
}> {
  const mode = input.defaultMode ?? "set";

  if (input.file) {
    if (input.file.buffer.byteLength > INVENTORY_IMPORT_LIMITS.maxBytes) {
      throw new Error(
        `Archivo demasiado grande (máx ${Math.floor(INVENTORY_IMPORT_LIMITS.maxBytes / 1000)} KB).`
      );
    }
    const format = detectImportFormat(input.file.filename, input.file.mime);
    if (!format) {
      throw new Error("Formato no soportado. Usá CSV, TSV, Excel (.xlsx) o JSON.");
    }
    if (format === "xlsx") {
      const rows = await parseInventoryExcelBuffer(input.file.buffer, mode);
      return { format, rows };
    }
    const text = input.file.buffer.toString("utf8");
    if (format === "json") return { format, rows: parseInventoryJson(text, mode) };
    return { format, rows: parseInventoryDelimited(text, mode) };
  }

  const text = (input.text ?? "").trim();
  if (!text) throw new Error("No hay datos para importar.");
  if (Buffer.byteLength(text, "utf8") > INVENTORY_IMPORT_LIMITS.maxBytes) {
    throw new Error("El contenido pegado supera el límite de tamaño.");
  }

  if (text.startsWith("{") || text.startsWith("[")) {
    const rows = parseInventoryJson(text, mode);
    if (rows.length > 0) return { format: "json", rows };
  }

  const rows = parseInventoryDelimited(text, mode);
  const format: InventoryImportFormat = text.includes("\t") ? "tsv" : "csv";
  return { format, rows };
}

/** Build a CSV template (optionally prefilled). */
export function buildInventoryCsvTemplate(
  rows: Array<{ slug: string; sku?: string | null; onHand: number }> = []
): string {
  const header = "slug,sku,on_hand";
  if (rows.length === 0) {
    return `${header}\nejemplo-producto,SKU-001,10\n`;
  }
  const body = rows
    .map((r) => `${escapeCsv(r.slug)},${escapeCsv(r.sku ?? "")},${r.onHand}`)
    .join("\n");
  return `${header}\n${body}\n`;
}

export function buildInventoryTsvTemplate(
  rows: Array<{ slug: string; sku?: string | null; onHand: number }> = []
): string {
  const header = "slug\tsku\ton_hand";
  if (rows.length === 0) {
    return `${header}\nejemplo-producto\tSKU-001\t10\n`;
  }
  const body = rows
    .map((r) => `${r.slug}\t${r.sku ?? ""}\t${r.onHand}`)
    .join("\n");
  return `${header}\n${body}\n`;
}

export function buildInventoryJsonTemplate(
  rows: Array<{ slug: string; sku?: string | null; name?: string; onHand: number }> = []
): string {
  const payload =
    rows.length === 0
      ? [{ slug: "ejemplo-producto", sku: "SKU-001", on_hand: 10 }]
      : rows.map((r) => ({
          slug: r.slug,
          sku: r.sku ?? null,
          name: r.name ?? undefined,
          on_hand: r.onHand,
        }));
  return `${JSON.stringify(payload, null, 2)}\n`;
}

export async function buildInventoryExcelTemplate(
  rows: Array<{ slug: string; sku?: string | null; name?: string; onHand: number }> = []
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Gadget Technology";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("Inventario", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = [
    { header: "slug", key: "slug", width: 36 },
    { header: "sku", key: "sku", width: 18 },
    { header: "name", key: "name", width: 40 },
    { header: "on_hand", key: "on_hand", width: 12 },
  ];
  sheet.getRow(1).font = { bold: true };

  if (rows.length === 0) {
    sheet.addRow({
      slug: "ejemplo-producto",
      sku: "SKU-001",
      name: "Ejemplo",
      on_hand: 10,
    });
  } else {
    for (const row of rows) {
      sheet.addRow({
        slug: row.slug,
        sku: row.sku ?? "",
        name: row.name ?? "",
        on_hand: row.onHand,
      });
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
