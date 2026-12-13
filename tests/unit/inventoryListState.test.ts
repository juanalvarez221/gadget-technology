import { describe, expect, it } from "vitest";
import {
  DEFAULT_INVENTORY_LIST_STATE,
  inventoryListHref,
  inventoryListSearch,
  isDefaultInventoryListState,
  parseInventoryListCookie,
  parseInventoryListState,
  resolveInventoryListState,
} from "@/lib/ops/inventoryListState";

describe("inventory list state", () => {
  it("round-trips a filtered recorte", () => {
    const state = {
      category: "mouses",
      query: "g203",
      stock: "low" as const,
      photo: "missing" as const,
      sort: "name" as const,
      page: 3,
    };
    const qs = inventoryListSearch(state);
    expect(qs).toBe("?cat=mouses&q=g203&stock=low&photo=missing&page=3");
    expect(parseInventoryListState(qs)).toEqual(state);
    expect(inventoryListHref(state)).toBe(
      "/dashboard/inventory?cat=mouses&q=g203&stock=low&photo=missing&page=3"
    );
  });

  it("omits defaults from the query string", () => {
    expect(inventoryListSearch(DEFAULT_INVENTORY_LIST_STATE)).toBe("");
    expect(isDefaultInventoryListState(DEFAULT_INVENTORY_LIST_STATE)).toBe(true);
  });

  it("rejects junk without throwing", () => {
    expect(
      parseInventoryListState({
        cat: "../etc",
        stock: "nope",
        photo: "x",
        page: "-2",
        sort: "price; drop table",
        q: "  g203  ",
      })
    ).toEqual({
      category: "all",
      query: "g203",
      stock: "all",
      photo: "all",
      sort: "name",
      page: 1,
    });
  });

  it("prefers URL over cookie, cookie over defaults", () => {
    const url = parseInventoryListState("?cat=teclados");
    const cookie = parseInventoryListCookie(
      encodeURIComponent("cat=mouses&page=2")
    );
    expect(resolveInventoryListState(url, cookie).category).toBe("teclados");
    expect(
      resolveInventoryListState(DEFAULT_INVENTORY_LIST_STATE, cookie)
    ).toEqual({
      category: "mouses",
      query: "",
      stock: "all",
      photo: "all",
      sort: "name",
      page: 2,
    });
  });

  it("keeps the 'recent' sort so ops can resume where they left off", () => {
    expect(parseInventoryListState("?sort=recent").sort).toBe("recent");
    expect(parseInventoryListState("?sort=whatever").sort).toBe("name");
  });
});
