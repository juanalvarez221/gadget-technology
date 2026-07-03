import { conversations, advisorRecommendations } from "@/data/dashboardMock";

export function ConversationsMock() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="glass-card rounded-xl p-6">
        <h3 className="mb-4 font-semibold">Conversaciones recientes</h3>
        <ul className="divide-y divide-border">
          {conversations.map((c) => (
            <li key={c.id} className="py-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium">{c.customer}</span>
                <span className="text-xs text-muted">{c.time}</span>
              </div>
              <p className="text-muted">{c.topic}</p>
              <p className="mt-1 line-clamp-1 text-xs">{c.lastMessage}</p>
              <span className="mt-1 inline-block rounded-full bg-surface px-2 py-0.5 text-xs text-cyan">
                {c.channel}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="glass-card rounded-xl p-6">
        <h3 className="mb-4 font-semibold">Recomendados por el asesor</h3>
        <ul className="space-y-3">
          {advisorRecommendations.map((r) => (
            <li key={r.product} className="flex justify-between text-sm">
              <div>
                <p className="font-medium">{r.product}</p>
                <p className="text-xs text-muted">{r.reason}</p>
              </div>
              <span className="text-violet">{r.times}x</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
