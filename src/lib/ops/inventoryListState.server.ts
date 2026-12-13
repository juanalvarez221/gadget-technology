import "server-only";
import { cookies } from "next/headers";
import {
  DEFAULT_INVENTORY_LIST_STATE,
  INVENTORY_LIST_COOKIE,
  inventoryListHref,
  parseInventoryListCookie,
  parseInventoryListState,
  resolveInventoryListState,
  type InventoryListState,
} from "@/lib/ops/inventoryListState";

export async function readInventoryListState(searchParams?: {
  cat?: string;
  q?: string;
  stock?: string;
  photo?: string;
  page?: string;
}): Promise<InventoryListState> {
  const urlState = parseInventoryListState(searchParams ?? {});
  const jar = await cookies();
  const cookieState = parseInventoryListCookie(
    jar.get(INVENTORY_LIST_COOKIE)?.value
  );
  return resolveInventoryListState(urlState, cookieState);
}

export async function inventoryBackHref(): Promise<string> {
  const state = await readInventoryListState();
  if (
    state.category === DEFAULT_INVENTORY_LIST_STATE.category &&
    state.query === DEFAULT_INVENTORY_LIST_STATE.query &&
    state.stock === DEFAULT_INVENTORY_LIST_STATE.stock &&
    state.photo === DEFAULT_INVENTORY_LIST_STATE.photo &&
    state.page === DEFAULT_INVENTORY_LIST_STATE.page
  ) {
    return inventoryListHref(DEFAULT_INVENTORY_LIST_STATE);
  }
  return inventoryListHref(state);
}
