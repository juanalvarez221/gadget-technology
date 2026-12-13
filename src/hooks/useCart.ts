"use client";

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { beaconCartSnapshot, syncCartSnapshot } from "@/lib/cartSnapshotClient";
import { trackAnalyticsEvents } from "@/lib/analytics/client";

export interface CartLine {
  slug: string;
  qty: number;
}

const STORAGE_KEY = "gt-cart-v1";
/** Referencia estable para SSR / getServerSnapshot (requerido por React). */
const EMPTY_CART: CartLine[] = [];

let lines: CartLine[] = EMPTY_CART;
let hydrated = false;
const listeners = new Set<() => void>();
let syncTimer: number | undefined;

function emit() {
  for (const listener of listeners) listener();
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    /* ignore quota / private mode */
  }
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as CartLine[];
    if (!Array.isArray(parsed)) return;
    lines = parsed
      .filter((l) => l && typeof l.slug === "string" && Number(l.qty) > 0)
      .map((l) => ({
        slug: l.slug,
        qty: Math.min(99, Math.max(1, Math.floor(Number(l.qty)))),
      }));
  } catch {
    lines = EMPTY_CART;
  }
}

function getSnapshot(): CartLine[] {
  ensureHydrated();
  return lines;
}

function getServerSnapshot(): CartLine[] {
  return EMPTY_CART;
}

function subscribe(listener: () => void) {
  ensureHydrated();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function scheduleServerSync(next: CartLine[]) {
  if (typeof window === "undefined") return;
  if (syncTimer) window.clearTimeout(syncTimer);
  syncTimer = window.setTimeout(() => {
    void syncCartSnapshot({
      lines: next.map((l) => ({ slug: l.slug, qty: l.qty })),
      source: "sync",
      checkoutStep: "cart",
    });
  }, 1800);
}

function setLines(next: CartLine[]) {
  lines = next;
  persist();
  emit();
  scheduleServerSync(next);
}

export function addToCart(slug: string, qty = 1) {
  ensureHydrated();
  const amount = Math.min(99, Math.max(1, Math.floor(qty)));
  const existing = lines.find((l) => l.slug === slug);
  if (existing) {
    setLines(
      lines.map((l) =>
        l.slug === slug ? { ...l, qty: Math.min(99, l.qty + amount) } : l
      )
    );
  } else {
    setLines([...lines, { slug, qty: amount }]);
  }
  trackAnalyticsEvents([
    { kind: "add_to_cart", product_slug: slug, quantity: amount },
  ]);
}

export function setCartQty(slug: string, qty: number) {
  ensureHydrated();
  const nextQty = Math.floor(qty);
  if (nextQty <= 0) {
    setLines(lines.filter((l) => l.slug !== slug));
    return;
  }
  setLines(
    lines.map((l) =>
      l.slug === slug ? { ...l, qty: Math.min(99, nextQty) } : l
    )
  );
}

export function removeFromCart(slug: string) {
  ensureHydrated();
  setLines(lines.filter((l) => l.slug !== slug));
}

export function clearCart() {
  ensureHydrated();
  setLines(EMPTY_CART);
}

export function getCartCount(cart: CartLine[] = lines): number {
  return cart.reduce((sum, l) => sum + l.qty, 0);
}

/** Flush cart snapshot on tab hide/close (strategic abandon capture). */
function bindCartUnloadBeacon() {
  if (typeof window === "undefined") return () => undefined;

  const flush = () => {
    ensureHydrated();
    if (lines.length === 0) return;
    beaconCartSnapshot({
      lines: lines.map((l) => ({ slug: l.slug, qty: l.qty })),
      checkoutStep: "cart",
      source: "beacon",
    });
  };

  const onVisibility = () => {
    if (document.visibilityState === "hidden") flush();
  };

  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    window.removeEventListener("pagehide", flush);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

export function useCart() {
  const cart = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const count = useMemo(() => getCartCount(cart), [cart]);
  const unloadBound = useRef(false);

  useEffect(() => {
    if (unloadBound.current) return;
    unloadBound.current = true;
    return bindCartUnloadBeacon();
  }, []);

  return {
    cart,
    count,
    add: useCallback((slug: string, qty?: number) => addToCart(slug, qty), []),
    setQty: useCallback((slug: string, qty: number) => setCartQty(slug, qty), []),
    remove: useCallback((slug: string) => removeFromCart(slug), []),
    clear: useCallback(() => clearCart(), []),
  };
}
