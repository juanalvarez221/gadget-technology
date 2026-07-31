/** Client-safe time formatting for chat UIs — no catalog/server deps. */
export function formatChatTime(date = new Date()) {
  return date.toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
