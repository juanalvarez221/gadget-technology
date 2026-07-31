"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SearchableSelectOption {
  value: string;
  label: string;
  /** Optional secondary line (e.g. dial code) */
  hint?: string;
}

interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  emptyMessage?: string;
  /** When false (default), only values from `options` are accepted. */
  allowCustom?: boolean;
  className?: string;
  id?: string;
  name?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

/**
 * Combobox: type to filter, pick from the list. No native `<select>` “Seleccionar”.
 */
export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "Escribí para buscar…",
  searchPlaceholder,
  disabled = false,
  emptyMessage = "Sin coincidencias",
  allowCustom = false,
  className,
  id,
  name,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: SearchableSelectProps) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value]
  );

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);

  const displayQuery = open ? query : selected?.label ?? (allowCustom ? value : "");

  const filtered = useMemo(() => {
    const q = normalize(query);
    if (!q) return options;
    return options.filter((o) => {
      const hay = normalize(`${o.label} ${o.value} ${o.hint ?? ""}`);
      return hay.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-index="${highlight}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [highlight, open]);

  const commit = useCallback(
    (next: string) => {
      onChange(next);
      setOpen(false);
      setQuery("");
      inputRef.current?.blur();
    },
    [onChange]
  );

  const openList = () => {
    if (disabled) return;
    setOpen(true);
    setQuery("");
    setHighlight(0);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      setHighlight((h) => Math.min(h + 1, Math.max(filtered.length - 1, 0)));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      setHighlight((h) => Math.max(h - 1, 0));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      const pick = filtered[highlight];
      if (pick) {
        commit(pick.value);
        return;
      }
      if (allowCustom && query.trim()) {
        commit(query.trim());
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      setQuery("");
      return;
    }
    if (event.key === "Tab") {
      setOpen(false);
      setQuery("");
    }
  };

  const showClear = Boolean(value) && !disabled;

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          placeholder={open ? (searchPlaceholder ?? placeholder) : placeholder}
          value={displayQuery}
          onChange={(e) => {
            if (!open) setOpen(true);
            setQuery(e.target.value);
            setHighlight(0);
            if (allowCustom) {
              // Live custom values only when explicitly allowed (e.g. city free-text).
              onChange(e.target.value);
            } else if (value) {
              // Typing invalidates a prior selection until a list item is chosen.
              onChange("");
            }
          }}
          onFocus={openList}
          onClick={openList}
          onKeyDown={onKeyDown}
          className={cn(
            "h-12 w-full rounded-xl border border-gt-border bg-gt-surface py-2 pl-3.5 pr-16 text-sm text-foreground outline-none transition",
            "placeholder:text-gt-text-muted",
            "focus:border-gt-yellow/50 focus:ring-2 focus:ring-gt-yellow/30",
            "disabled:cursor-not-allowed disabled:opacity-50",
            ariaInvalid && "border-destructive/60 focus:border-destructive/60 focus:ring-destructive/25"
          )}
        />
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center gap-0.5 pr-2">
          {showClear ? (
            <button
              type="button"
              tabIndex={-1}
              className="pointer-events-auto rounded-md p-1.5 text-gt-text-muted transition hover:bg-gt-bg/60 hover:text-foreground"
              aria-label="Limpiar"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onChange("");
                setQuery("");
                setHighlight(0);
                setOpen(true);
                inputRef.current?.focus();
              }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
          <ChevronDown
            className={cn(
              "h-4 w-4 text-gt-text-muted transition-transform",
              open && "rotate-180"
            )}
            aria-hidden
          />
        </div>
      </div>

      {open && !disabled ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="absolute z-40 mt-1.5 max-h-60 w-full overflow-auto rounded-xl border border-gt-border bg-gt-surface py-1 shadow-[0_12px_40px_rgba(0,0,0,0.35)]"
        >
          {filtered.length === 0 ? (
            <li className="px-3.5 py-2.5 text-sm text-gt-text-muted">{emptyMessage}</li>
          ) : (
            filtered.map((option, index) => {
              const active = option.value === value;
              const highlighted = index === highlight;
              return (
                <li
                  key={option.value}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={active}
                  data-index={index}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 px-3.5 py-2.5 text-sm transition",
                    highlighted && "bg-gt-yellow/15 text-foreground",
                    active && !highlighted && "bg-gt-bg/50",
                    !highlighted && "hover:bg-gt-bg/40"
                  )}
                  onMouseEnter={() => setHighlight(index)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commit(option.value);
                  }}
                >
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {option.hint ? (
                    <span className="shrink-0 text-xs text-gt-text-muted">{option.hint}</span>
                  ) : null}
                  {active ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-gt-yellow" aria-hidden />
                  ) : (
                    <span className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  )}
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}
