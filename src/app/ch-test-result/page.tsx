import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { chPreviewDb, chPreviewOrigin } from "@/lib/ch-preview";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function ChTestResult({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string | string[] }>;
}) {
  if (!chPreviewOrigin(await headers())) notFound();
  const { session_id: sessionId } = await searchParams;
  if (typeof sessionId !== "string" || !/^cs_test_[A-Za-z0-9]+$/.test(sessionId)) notFound();
  const { data, error } = await chPreviewDb().from("ch_test_orders")
    .select("order_number,total_cents,payment_status,order_status")
    .eq("stripe_session_id", sessionId).maybeSingle();

  const paid = !error && data?.payment_status === "paid" && data?.order_status === "confirmed";
  const message = error ? "Teststatus derzeit nicht verfügbar."
    : paid ? "Testzahlung bestätigt"
    : "Warten auf die Bestätigung durch Stripe";
  return (
    <main className="mx-auto max-w-xl px-6 py-20 text-slate-900">
      <p className="mb-3 text-sm font-semibold uppercase text-slate-600">EliteCV Schweiz · Sandbox</p>
      <h1 className="mb-5 text-3xl font-bold">{message}</h1>
      {data && !error && (
        <p className="mb-4">Testauftrag #{data.order_number} · CHF {(Number(data.total_cents) / 100).toFixed(2)}</p>
      )}
      <p className="mb-6">Keine echte Zahlung, kein produktiver Auftrag, keine Kunden-E-Mail.</p>
      {!paid && <a className="mr-5 underline" href={`/ch-test-result?session_id=${encodeURIComponent(sessionId)}`}>Status aktualisieren</a>}
      <a className="underline" href="/">Zurück zur Testseite</a>
    </main>
  );
}
