import type {
  InventoryImportMode,
  InventoryImportRawRow,
} from "@/modules/admin/inventory/inventoryMath";

export interface InventoryImportPreviewRow {
  sourceRow: number;
  key: string;
  keyKind: InventoryImportRawRow["keyKind"];
  mode: InventoryImportMode;
  quantity: number;
  slug: string | null;
  name: string | null;
  currentOnHand: number | null;
  reserved: number | null;
  nextOnHand: number | null;
  status: "ok" | "error";
  message?: string;
}

export interface InventoryImportPreview {
  token: string;
  format: string;
  mode: InventoryImportMode;
  total: number;
  okCount: number;
  errorCount: number;
  rows: InventoryImportPreviewRow[];
  expiresAt: string;
}
