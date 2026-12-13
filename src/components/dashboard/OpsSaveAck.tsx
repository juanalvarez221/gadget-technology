"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CheckCircle2 } from "lucide-react";
import { OpsActionButton } from "@/components/dashboard/ops";

const STORAGE_KEY = "gadget-ops-save-ack";
const EVENT_NAME = "gadget-ops-save-ack";

export interface OpsSaveAckPayload {
  title: string;
  message: string;
}

let memoryAck: OpsSaveAckPayload | null = null;

function isPayload(value: unknown): value is OpsSaveAckPayload {
  if (!value || typeof value !== "object") return false;
  const rec = value as Record<string, unknown>;
  return typeof rec.title === "string" && typeof rec.message === "string";
}

function readStored(): OpsSaveAckPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryAck;
    const parsed: unknown = JSON.parse(raw);
    return isPayload(parsed) ? parsed : memoryAck;
  } catch {
    return memoryAck;
  }
}

function notify() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(EVENT_NAME));
}

export function persistSaveAck(payload: OpsSaveAckPayload) {
  memoryAck = payload;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // sessionStorage can be blocked; memory + event still cover this turn.
  }
  notify();
}

export function clearSaveAck() {
  memoryAck = null;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  notify();
}

export function peekSaveAck(): OpsSaveAckPayload | null {
  return memoryAck ?? readStored();
}

function subscribeSaveAck(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(EVENT_NAME, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(EVENT_NAME, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export function useSaveAck(): OpsSaveAckPayload | null {
  return useSyncExternalStore(subscribeSaveAck, peekSaveAck, () => null);
}

export function OpsSaveAckDialog({
  ack,
  onClose,
}: {
  ack: OpsSaveAckPayload | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!ack) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [ack, onClose]);

  if (!ack) return null;
  return (
    <div
      className="fixed inset-0 z-[2147483647] flex items-center justify-center bg-black/70 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="ops-save-ack-title"
        aria-describedby="ops-save-ack-desc"
        className="w-full max-w-md rounded-[var(--ops-radius-lg)] border border-[var(--ops-success)]/40 bg-[var(--gt-surface)] p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 size-6 shrink-0 text-[var(--ops-success)]"
            aria-hidden
          />
          <div className="min-w-0 space-y-1">
            <h2
              id="ops-save-ack-title"
              className="text-base font-semibold text-[var(--ops-text-primary)]"
            >
              {ack.title}
            </h2>
            <p
              id="ops-save-ack-desc"
              className="text-sm leading-relaxed text-[var(--ops-text-secondary)]"
            >
              {ack.message}
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <OpsActionButton
            type="button"
            variant="primary"
            autoFocus
            onClick={onClose}
          >
            Listo
          </OpsActionButton>
        </div>
      </div>
    </div>
  );
}

export function OpsSaveAckHost() {
  const ack = useSaveAck();
  return <OpsSaveAckDialog ack={ack} onClose={clearSaveAck} />;
}
