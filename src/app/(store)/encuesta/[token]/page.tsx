import Link from "next/link";
import { notFound } from "next/navigation";
import { getFeedbackByToken } from "@/modules/mail/feedback.server";
import { SurveyForm } from "./SurveyForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Tu opinión | Gadget Technology",
  robots: { index: false, follow: false },
};

export default async function SurveyPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!token || token.length < 20) notFound();

  const feedback = await getFeedbackByToken(token);
  if (!feedback) notFound();

  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-md flex-col justify-center px-4 py-14">
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gt-text-muted">
        Pedido {feedback.orderReference}
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
        Experiencia de compra
      </h1>
      <p className="mt-2 text-sm text-gt-text-secondary">
        Solo te pedimos un minuto. Sin spam, sin encuestas largas.
      </p>

      <div className="mt-8">
        {feedback.alreadySubmitted ? (
          <div className="rounded-2xl border border-gt-border bg-gt-surface/80 px-6 py-8 text-center">
            <p className="text-lg font-medium text-foreground">Ya respondiste</p>
            <p className="mt-2 text-sm text-gt-text-secondary">
              {feedback.score
                ? `Tu puntaje fue ${feedback.score}/5. Gracias.`
                : "Gracias por tu feedback."}
            </p>
          </div>
        ) : (
          <SurveyForm token={feedback.token} firstName={feedback.customerFirstName} />
        )}
      </div>

      <p className="mt-8 text-center text-sm text-gt-text-muted">
        <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
          Volver a la tienda
        </Link>
      </p>
    </div>
  );
}
