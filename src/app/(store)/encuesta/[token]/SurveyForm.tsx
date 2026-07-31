"use client";

import { useState, useTransition } from "react";
import { submitFeedbackAction } from "./actions";

const SCORES = [
  { value: 1, label: "1", hint: "Malo" },
  { value: 2, label: "2", hint: "" },
  { value: 3, label: "3", hint: "Bien" },
  { value: 4, label: "4", hint: "" },
  { value: 5, label: "5", hint: "Excelente" },
] as const;

export function SurveyForm({
  token,
  firstName,
}: {
  token: string;
  firstName: string;
}) {
  const [score, setScore] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (done) {
    return (
      <div className="rounded-2xl border border-gt-border bg-gt-surface/80 px-6 py-8 text-center">
        <p className="text-lg font-medium text-foreground">Gracias</p>
        <p className="mt-2 text-sm text-gt-text-secondary">
          Ya guardamos tu respuesta. Nos ayuda a mejorar.
        </p>
      </div>
    );
  }

  return (
    <form
      className="space-y-6 rounded-2xl border border-gt-border bg-gt-surface/80 px-5 py-6 sm:px-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!score) {
          setError("Elegí un puntaje del 1 al 5");
          return;
        }
        setError(null);
        startTransition(async () => {
          const result = await submitFeedbackAction({
            token,
            score,
            comment: comment.trim() || undefined,
          });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setDone(true);
        });
      }}
    >
      <div>
        <p className="text-sm text-gt-text-secondary">
          {firstName ? `${firstName}, ¿` : "¿"}cómo te fue con la compra?
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {SCORES.map((item) => {
            const active = score === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setScore(item.value)}
                className={
                  active
                    ? "flex h-12 w-12 items-center justify-center rounded-xl border border-gt-yellow bg-gt-yellow/15 font-mono text-sm font-semibold text-gt-yellow"
                    : "flex h-12 w-12 items-center justify-center rounded-xl border border-gt-border bg-gt-bg/40 font-mono text-sm text-foreground transition hover:border-gt-yellow/40"
                }
                aria-label={`Puntaje ${item.value}${item.hint ? ` (${item.hint})` : ""}`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-gt-text-muted">
          <span>Malo</span>
          <span>Excelente</span>
        </div>
      </div>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-foreground">
          Comentario <span className="font-normal text-gt-text-muted">(opcional)</span>
        </span>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={1000}
          rows={4}
          className="w-full resize-none rounded-xl border border-gt-border bg-gt-bg/40 px-3.5 py-3 text-sm text-foreground outline-none transition focus:border-gt-yellow/50 focus:ring-2 focus:ring-gt-yellow/30"
          placeholder="¿Algo que podamos mejorar?"
        />
      </label>

      {error ? (
        <p className="text-sm text-gt-error" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gt-yellow px-4 text-sm font-semibold text-black transition hover:bg-gt-yellow-hover disabled:opacity-60"
      >
        {pending ? "Enviando…" : "Enviar"}
      </button>
    </form>
  );
}
