"use client";

import { Check, CheckCheck } from "lucide-react";
import type { AdvisorMessage as AdvisorMessageType } from "@/types/advisor";
import { InspectorAvatar } from "@/components/shared/InspectorAvatar";
import { cn } from "@/lib/cn";
import { VOICE_LABEL_RE } from "@/modules/inspector/voice";

interface ChatMessageProps {
  message: AdvisorMessageType;
  showAvatar?: boolean;
  time?: string;
  status?: "sent" | "delivered" | "read";
  className?: string;
  vivid?: boolean;
}

function formatBubbleTime(fallback?: string) {
  if (fallback) return fallback;
  return "";
}

/** Normaliza guiones tipográficos residuales en el copy. */
function cleanCopy(text: string) {
  return text
    .replace(/\s*[—–]+\s*/g, ". ")
    .replace(/\s*·\s*/g, ", ")
    .replace(/\s*→\s*/g, ": ")
    .replace(/\s{2,}/g, " ")
    .replace(/\.\s*\./g, ".")
    .replace(/,\s*,/g, ",")
    .trim();
}

const MARKDOWN_LINK = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
const BARE_URL = /(https?:\/\/[^\s]+)/g;

function renderLinkedText(text: string) {
  const nodes: Array<{ type: "text" | "link"; text: string; href?: string }> = [];
  const md = [...text.matchAll(MARKDOWN_LINK)];
  if (md.length > 0) {
    let cursor = 0;
    for (const match of md) {
      const index = match.index ?? 0;
      if (index > cursor) {
        nodes.push({ type: "text", text: text.slice(cursor, index) });
      }
      nodes.push({ type: "link", text: match[1] ?? match[2]!, href: match[2] });
      cursor = index + match[0].length;
    }
    if (cursor < text.length) nodes.push({ type: "text", text: text.slice(cursor) });
  } else {
    const parts = text.split(BARE_URL);
    for (const part of parts) {
      if (!part) continue;
      if (/^https?:\/\//.test(part)) {
        const label = /wa\.me\//i.test(part) ? "Abrir WhatsApp" : part;
        nodes.push({ type: "link", text: label, href: part });
      } else {
        nodes.push({ type: "text", text: part });
      }
    }
  }

  return nodes.map((node, i) =>
    node.type === "link" && node.href ? (
      <a
        key={i}
        href={node.href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-gt-yellow underline decoration-gt-yellow/40 underline-offset-2 hover:decoration-gt-yellow"
      >
        {node.text}
      </a>
    ) : (
      <span key={i}>{node.text}</span>
    )
  );
}

type Block =
  | { type: "paragraph"; text: string; lead?: boolean }
  | { type: "list"; items: string[] }
  | { type: "labeled"; label: string; text: string }
  | { type: "product"; title: string; detail?: string };

function parseAdvisorBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  const sections = content.split(/\n\n+/).map((s) => s.trim()).filter(Boolean);

  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const section = sections[sIdx]!;
    const lines = section.split("\n").map((l) => l.trim()).filter(Boolean);

    const listItems = lines.filter((l) => /^[•\-\*]\s+/.test(l) || /^\d+[\.)]\s+/.test(l));
    if (listItems.length >= 2 && listItems.length === lines.length) {
      blocks.push({
        type: "list",
        items: listItems.map((l) =>
          cleanCopy(l.replace(/^[•\-\*]\s+/, "").replace(/^\d+[\.)]\s+/, ""))
        ),
      });
      continue;
    }

    // Bloque producto: título + detalle indentado o en línea siguiente
    if (
      lines.length >= 2 &&
      !/^[•\-\*]/.test(lines[0]!) &&
      (/^\$|COP|Certeza|Precio|Sirve|Specs|Perfil/i.test(lines[1]!) ||
        /^\d/.test(lines[1]!.replace(/\D/g, "").slice(0, 1)))
    ) {
      blocks.push({
        type: "product",
        title: cleanCopy(lines[0]!),
        detail: cleanCopy(lines.slice(1).join(" ")),
      });
      continue;
    }

    const joined = lines.join("\n");
    const labelMatch = VOICE_LABEL_RE.exec(joined);
    if (labelMatch?.[1]) {
      blocks.push({
        type: "labeled",
        label: labelMatch[1].replace(/:$/, ""),
        text: cleanCopy(joined.slice(labelMatch[0].length)),
      });
      continue;
    }

    blocks.push({
      type: "paragraph",
      lead: sIdx === 0,
      text: /https?:\/\//.test(joined) ? joined : cleanCopy(joined),
    });
  }

  return blocks;
}

export function ChatMessage({
  message,
  showAvatar = true,
  time,
  status = "read",
  className,
  vivid = false,
}: ChatMessageProps) {
  const isAdvisor = message.role === "advisor";
  const displayTime = formatBubbleTime(time);
  const userParagraphs = message.content.split(/\n\n+/).filter(Boolean);
  const advisorBlocks = isAdvisor ? parseAdvisorBlocks(message.content) : [];

  return (
    <div
      id={message.id}
      data-chat-message
      data-message-id={message.id}
      data-role={message.role}
      className={cn(
        "flex w-full gap-2",
        isAdvisor ? "justify-start" : "justify-end",
        !showAvatar && isAdvisor && "pl-10",
        className
      )}
    >
      {isAdvisor && showAvatar && (
        <InspectorAvatar
          size="xs"
          showRing={false}
          className={cn(
            "mt-1 border border-gt-border-accent/80",
            vivid && "shadow-[0_0_12px_rgba(255,120,0,0.2)]"
          )}
        />
      )}

      <div
        className={cn(
          "chat-bubble relative max-w-[min(88%,22rem)] px-3.5 pb-1.5 pt-2.5 text-sm leading-[1.55] sm:max-w-[85%] sm:text-sm",
          isAdvisor
            ? cn(
                "chat-bubble--advisor rounded-2xl rounded-tl-sm text-foreground",
                vivid
                  ? "border border-gt-yellow/20 bg-gradient-to-br from-[#222228] to-[#16161A] shadow-[0_4px_24px_rgba(0,0,0,0.45),0_0_0_1px_rgba(255,120,0,0.08)]"
                  : "bg-[#1A1A1F] shadow-[0_1px_1px_rgba(0,0,0,0.35)]"
              )
            : "chat-bubble--user rounded-2xl rounded-tr-sm bg-[#FF7800] text-[#12120A] shadow-[0_2px_12px_rgba(255,120,0,0.35)]"
        )}
      >
        <span
          className={cn(
            "chat-bubble-tail absolute top-0 h-3 w-2.5",
            isAdvisor ? "chat-bubble-tail--advisor -left-1.5" : "chat-bubble-tail--user -right-1.5",
            vivid && isAdvisor && "chat-bubble-tail--advisor-vivid"
          )}
          aria-hidden
        />

        {isAdvisor && vivid && (
          <span
            className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-gt-yellow/40 to-transparent"
            aria-hidden
          />
        )}

        {isAdvisor ? (
          <div className="space-y-3 text-pretty [overflow-wrap:anywhere]">
            {advisorBlocks.map((block, i) => {
              if (block.type === "list") {
                return (
                  <ul key={i} className="space-y-2 pl-0">
                    {block.items.map((item, j) => (
                      <li key={j} className="flex gap-2.5 text-sm leading-snug sm:text-sm">
                        <span
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gt-yellow/80"
                          aria-hidden
                        />
                        <span className="text-gt-text-secondary">{renderLinkedText(item)}</span>
                      </li>
                    ))}
                  </ul>
                );
              }

              if (block.type === "labeled") {
                return (
                  <div key={i} className="space-y-0.5">
                    <p className="text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-gt-yellow/85">
                      {block.label}
                    </p>
                    <p className="leading-relaxed text-foreground">
                      {renderLinkedText(block.text)}
                    </p>
                  </div>
                );
              }

              if (block.type === "product") {
                return (
                  <div
                    key={i}
                    className="rounded-lg border border-white/5 bg-black/20 px-2.5 py-2"
                  >
                    <p className="font-medium leading-snug text-foreground">{block.title}</p>
                    {block.detail && (
                      <p className="mt-1 text-sm leading-relaxed text-gt-text-secondary">
                        {renderLinkedText(block.detail)}
                      </p>
                    )}
                  </div>
                );
              }

              return (
                <p
                  key={i}
                  className={cn(
                    "whitespace-pre-wrap leading-relaxed",
                    block.lead ? "text-foreground" : "text-gt-text-secondary"
                  )}
                >
                  {renderLinkedText(block.text)}
                </p>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2 text-pretty [overflow-wrap:anywhere]">
            {userParagraphs.map((block, i) => (
              <p key={i} className="whitespace-pre-wrap">
                {block}
              </p>
            ))}
          </div>
        )}

        <div
          className={cn(
            "mt-1.5 flex items-center justify-end gap-1 select-none",
            isAdvisor ? "text-muted" : "text-[#12120A]/65"
          )}
        >
          {displayTime && (
            <time className="type-caption font-mono tabular-nums tracking-tight">{displayTime}</time>
          )}
          {!isAdvisor && (
            <span className="inline-flex" aria-hidden>
              {status === "sent" ? (
                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
              ) : (
                <CheckCheck
                  className={cn("h-3.5 w-3.5", status === "read" && "text-[#0D5C3D]")}
                  strokeWidth={2.5}
                />
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function ChatDateChip({ label = "Hoy", vivid = false }: { label?: string; vivid?: boolean }) {
  return (
    <div className="flex justify-center py-1.5" data-chat-date>
      <span
        className={cn(
          "rounded-md px-2.5 py-1 type-kicker shadow-sm",
          vivid
            ? "bg-[#1A1008]/95 text-gt-yellow/90 ring-1 ring-gt-yellow/25"
            : "bg-[#1A1A1F]/90 text-gt-text-secondary ring-1 ring-white/5"
        )}
      >
        {label}
      </span>
    </div>
  );
}

export function withGroupedAvatars<T extends { role: string; id: string }>(messages: T[]) {
  return messages.map((msg, index) => {
    const prev = messages[index - 1];
    const showAvatar = msg.role === "advisor" && (!prev || prev.role !== "advisor");
    return { message: msg, showAvatar };
  });
}
