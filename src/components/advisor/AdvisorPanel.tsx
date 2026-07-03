"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageCircle, GitCompareArrows, ScanSearch, Target, Wallet, Flag } from "lucide-react";
import { advisorScenarios } from "@/data/advisorMock";
import { products } from "@/data/products";
import { ChatMessage } from "./ChatMessage";
import { QuickQuestionChips } from "./QuickQuestionChips";
import { ProductSuggestionCard } from "./ProductSuggestionCard";
import { BudgetGuideFlow } from "./BudgetGuideFlow";
import { Button } from "@/components/ui/button";
import { WHATSAPP_BASE_URL } from "@/lib/constants";

export function AdvisorPanel() {
  const [activeQuestion, setActiveQuestion] = useState(advisorScenarios[1].label);
  const [budgetRange, setBudgetRange] = useState<string | null>(null);

  const scenario = advisorScenarios.find((s) => s.label === activeQuestion) ?? advisorScenarios[1];
  const suggestedProducts = scenario.messages
    .flatMap((m) => m.productIds ?? [])
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => !!p);

  const compareSlugs = suggestedProducts.map((p) => p.slug).join(",");
  const ctx = scenario.context;

  return (
    <div className="space-y-8">
      <div className="analysis-accent text-sm leading-relaxed text-muted">
        Comprar tecnología no debería sentirse como adivinar. Dinos qué necesitas y
        reducimos el ruido del catálogo hasta encontrar opciones que tengan sentido.
      </div>

      <div>
        <p className="mb-3 font-mono text-[10px] uppercase tracking-widest text-muted">
          ¿Qué estás buscando?
        </p>
        <QuickQuestionChips
          questions={advisorScenarios.map((s) => s.label)}
          onSelect={setActiveQuestion}
          active={activeQuestion}
        />
      </div>

      <div className="lab-card-glow overflow-hidden rounded-2xl">
        <div className="flex items-center gap-3 border-b border-border/60 bg-surface/40 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-electric/25 bg-electric/10">
            <ScanSearch className="h-5 w-5 text-electric" />
          </div>
          <div>
            <p className="font-semibold">Asesoría Gadget</p>
            <p className="text-xs text-muted">Diagnóstico de compra · catálogo conectado</p>
          </div>
        </div>

        {ctx && (
          <div className="grid grid-cols-3 gap-px border-b border-border/60 bg-border/40">
            {[
              { icon: Target, label: "Uso", value: ctx.uso },
              { icon: Wallet, label: "Presupuesto", value: ctx.presupuesto },
              { icon: Flag, label: "Prioridad", value: ctx.prioridad },
            ].map((item) => (
              <div key={item.label} className="bg-background-secondary/80 px-4 py-3">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted">
                  <item.icon className="h-3 w-3 text-cyan" />
                  {item.label}
                </div>
                <p className="mt-1 text-xs font-medium">{item.value}</p>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-5 p-5">
          {scenario.messages.map((msg) => (
            <ChatMessage key={msg.id} message={msg} />
          ))}

          {suggestedProducts.length > 0 && (
            <div className="border-t border-border/60 pt-5">
              <p className="mb-1 text-sm font-semibold">Recomendación del catálogo</p>
              <p className="mb-4 text-xs text-muted">
                Opciones reales según tu consulta — puedes ver detalle o comparar.
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {suggestedProducts.map((p) => (
                  <ProductSuggestionCard key={p.id} product={p} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <BudgetGuideFlow selectedRange={budgetRange} onSelect={setBudgetRange} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button className="flex-1 btn-shimmer border-0" asChild>
          <a href={WHATSAPP_BASE_URL} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="h-4 w-4" />
            Hablar con un asesor
          </a>
        </Button>
        {suggestedProducts.length >= 2 && (
          <Button variant="outline" className="flex-1" asChild>
            <Link href={`/compare?products=${compareSlugs}`}>
              <GitCompareArrows className="h-4 w-4" />
              Comparar estas opciones
            </Link>
          </Button>
        )}
      </div>

      <p className="text-center text-xs text-muted">
        Demostración visual del servicio de orientación. La versión final se conectará al inventario real.
      </p>
    </div>
  );
}
