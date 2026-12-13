import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { InspectorAvatar } from "@/components/shared/InspectorAvatar";
import { OpsPanel } from "@/components/dashboard/ops";
import { AGENT_NAME } from "@/lib/constants";
import type { OpsConversationDetail } from "@/modules/inspector/opsConversations.server";

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(date);
}

function formatClock(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Bogota",
  }).format(date);
}

function dayKey(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
  }).format(date);
}

function dayLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Bogota",
  }).format(date);
}

function sourceLabel(source: string | null): string | null {
  if (!source) return null;
  const map: Record<string, string> = {
    groq: "Groq",
    gemini: "Gemini",
    openai: "OpenAI",
    deterministic: "Motor local",
    fallback: "Motor local",
  };
  return map[source] ?? source;
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[var(--ops-border)] py-2.5 last:border-0">
      <dt className="text-[var(--ops-text-secondary)]">{label}</dt>
      <dd className="max-w-[60%] text-right text-[var(--ops-text-primary)]">
        {value}
      </dd>
    </div>
  );
}

export function ConversationTranscript({
  conversation,
}: {
  conversation: OpsConversationDetail;
}) {
  const groups: Array<{ day: string; label: string; messages: OpsConversationDetail["messages"] }> =
    [];
  for (const message of conversation.messages) {
    const day = dayKey(message.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.messages.push(message);
    else {
      groups.push({
        day,
        label: dayLabel(message.createdAt),
        messages: [message],
      });
    }
  }

  return (
    <div className="space-y-4">
      <Link
        href="/dashboard/conversations"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--ops-text-secondary)] transition-colors hover:text-[var(--ops-text-primary)]"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Todas las asesorías
      </Link>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(16rem,0.9fr)]">
        <OpsPanel
          title={`Hilo con ${conversation.visitorLabel}`}
          description={`${conversation.messageCount} ${
            conversation.messageCount === 1 ? "mensaje" : "mensajes"
          } · ${formatWhen(conversation.lastMessageAt ?? conversation.createdAt)}`}
          bodyClassName="p-0"
        >
          {conversation.messages.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-[var(--ops-text-secondary)]">
              Esta sesión no tiene mensajes guardados.
            </p>
          ) : (
            <div className="space-y-6 px-4 py-4">
              {groups.map((group) => (
                <section key={group.day || group.label}>
                  {group.label ? (
                    <p className="mb-3 text-center text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ops-text-tertiary)]">
                      {group.label}
                    </p>
                  ) : null}
                  <ol className="space-y-3">
                    {group.messages.map((message) => {
                      const isUser = message.role === "user";
                      return (
                        <li key={message.id}>
                          <article
                            className={`flex gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"}`}
                          >
                            {isUser ? (
                              <div
                                className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--gt-surface-elevated)] text-[11px] font-semibold text-[var(--ops-text-secondary)]"
                                aria-hidden
                              >
                                {conversation.visitorLabel.slice(0, 1).toUpperCase()}
                              </div>
                            ) : (
                              <InspectorAvatar size="xs" showRing={false} />
                            )}
                            <div
                              className={`min-w-0 max-w-[min(42rem,86%)] ${
                                isUser ? "items-end" : "items-start"
                              } flex flex-col`}
                            >
                              <div className="mb-1 flex items-center gap-2 text-[11px] text-[var(--ops-text-tertiary)]">
                                <span className="font-medium">
                                  {isUser ? conversation.visitorLabel : AGENT_NAME}
                                </span>
                                <time dateTime={message.createdAt}>
                                  {formatClock(message.createdAt)}
                                </time>
                                {!isUser && sourceLabel(message.source) ? (
                                  <Badge
                                    variant="secondary"
                                    className="px-1.5 py-0 text-[10px]"
                                  >
                                    {sourceLabel(message.source)}
                                  </Badge>
                                ) : null}
                              </div>
                              <div
                                className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                                  isUser
                                    ? "rounded-tr-sm bg-[#1A1A1F] text-[var(--ops-text-primary)]"
                                    : "rounded-tl-sm border border-[var(--ops-border)] bg-[color-mix(in_oklab,var(--gt-surface)_70%,transparent)] text-[var(--ops-text-primary)]"
                                }`}
                              >
                                <p className="whitespace-pre-wrap">{message.content}</p>
                              </div>
                              {message.productSlugs.length > 0 ? (
                                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                                  {message.productSlugs.map((slug) => (
                                    <li key={slug}>
                                      <Badge variant="default" className="font-normal">
                                        {conversation.productNames[slug] ?? slug}
                                      </Badge>
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                            </div>
                          </article>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </OpsPanel>

        <div className="space-y-4">
          <OpsPanel title="Resumen">
            <dl className="text-sm">
              <MetaRow label="Visitante" value={conversation.visitorLabel} />
              <MetaRow
                label="Oficio / uso"
                value={conversation.occupation ?? "No declarado"}
              />
              <MetaRow
                label="Categoría"
                value={conversation.categorySlug ?? "—"}
              />
              <MetaRow
                label="Inicio"
                value={formatWhen(conversation.createdAt)}
              />
              <MetaRow
                label="Última actividad"
                value={formatWhen(
                  conversation.lastMessageAt ?? conversation.createdAt
                )}
              />
              <MetaRow
                label="Cuenta"
                value={
                  conversation.linkedToAccount ? "Vinculada" : "Anónima"
                }
              />
              <MetaRow
                label="Retención"
                value={`${conversation.retentionDays} días`}
              />
            </dl>
          </OpsPanel>

          <OpsPanel
            title="Productos sugeridos"
            description="Slugs enviados en el hilo."
          >
            {conversation.recommendedSlugs.length === 0 ? (
              <p className="text-sm text-[var(--ops-text-secondary)]">
                Todavía no se recomendó un producto en esta sesión.
              </p>
            ) : (
              <ul className="space-y-2">
                {conversation.recommendedSlugs.map((slug) => (
                  <li key={slug} className="text-sm">
                    <p className="font-medium text-[var(--ops-text-primary)]">
                      {conversation.productNames[slug] ?? slug}
                    </p>
                    <p className="ops-mono text-[11px] text-[var(--ops-text-tertiary)]">
                      {slug}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </OpsPanel>
        </div>
      </div>
    </div>
  );
}
