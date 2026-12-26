"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Market } from "../lib/markets";
import {
  ACTION_LABELS, PAYMENT_LABELS, WORK_LABELS,
  applyTestAction, availableTestActions, createTestOrders, filterTestOrders,
  formatTestAmount, getDisplayWorkStatus, summarizeTestOrders,
  type DisplayWorkStatus, type TestOrder, type TestOrderAction, type TestOrderFilters,
} from "../lib/admin-preview";
import { ADMIN_PREVIEW_STORAGE_KEY, readPreviewOrders, resetPreviewOrders, writePreviewOrders } from "../lib/admin-preview-store";

const markets: Record<Market, string> = { CH: "Schweiz", DE: "Deutschland", AT: "Österreich" };

const workColors: Record<DisplayWorkStatus, string> = {
  cancelled: "bg-slate-100 text-slate-600",
  waiting_payment: "bg-amber-50 text-amber-900",
  waiting_documents: "bg-orange-50 text-orange-900",
  ready: "bg-emerald-50 text-emerald-900",
  in_progress: "bg-blue-50 text-blue-900",
  review: "bg-violet-50 text-violet-900",
  delivered: "bg-slate-100 text-slate-700",
};

const field = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-[#99772B]";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("de-CH", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Zurich" }).format(new Date(iso));
}
function statusLabel(order: TestOrder) {
  const work = getDisplayWorkStatus(order);
  return <span className={`inline-flex rounded-md px-2 py-1 text-xs font-semibold ${workColors[work]}`}>{WORK_LABELS[work]}</span>;
}

export default function AdminDashboardPreview() {
  const [orders, setOrders] = useState<TestOrder[]>(createTestOrders);
  const [filters, setFilters] = useState<TestOrderFilters>({ market: "all", work: "all", search: "" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [storageReady, setStorageReady] = useState(false);
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    function sync() {
      try {
        setOrders(readPreviewOrders(window.localStorage));
        setStorageError("");
        setStorageReady(true);
      } catch {
        setStorageReady(false);
        setStorageError("Lokale Testdaten konnten nicht gelesen werden. Bitte Testdaten zurücksetzen oder Browser-Speicher prüfen.");
      }
    }
    queueMicrotask(() => {
      sync();
      const requestedOrder = new URLSearchParams(window.location.search).get("order");
      if (requestedOrder) setSelectedId(requestedOrder);
    });
    const onStorage = (event: StorageEvent) => {
      if (event.key === ADMIN_PREVIEW_STORAGE_KEY || event.key === null) sync();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const marketOrders = orders.filter((order) => filters.market === "all" || order.market === filters.market);
  const summary = summarizeTestOrders(marketOrders);
  const visibleOrders = filterTestOrders(orders, filters);
  const selected = visibleOrders.find((order) => order.id === selectedId) ?? null;

  function reset() {
    try {
      setOrders(resetPreviewOrders(window.localStorage));
      setStorageReady(true);
      setStorageError("");
      setSelectedId(null);
      setFilters({ market: "all", work: "all", search: "" });
      setFeedback("Alle fiktiven Aufträge wurden zurückgesetzt.");
      window.history.replaceState(window.history.state, "", window.location.pathname);
    } catch {
      setStorageError("Testdaten konnten nicht zurückgesetzt werden. Bitte Browser-Speicher prüfen.");
    }
  }

  function act(order: TestOrder, action: TestOrderAction) {
    if (!storageReady) return;
    try {
      // Read the latest snapshot so changes from another tab are not
      // normally overwritten by stale React state.
      const latest = readPreviewOrders(window.localStorage);
      const current = latest.find((item) => item.id === order.id);
      if (!current || !availableTestActions(current).includes(action)) {
        setOrders(latest);
        setFeedback("Dieser Testauftrag wurde bereits verändert. Die Ansicht wurde aktualisiert.");
        return;
      }
      const next = latest.map((item) => item.id === order.id ? applyTestAction(item, action) : item);
      setOrders(writePreviewOrders(window.localStorage, next));
      setStorageError("");
      setFeedback(`${order.id}: ${ACTION_LABELS[action]} – nur Simulation.`);
    } catch {
      setStorageError("Änderung konnte nicht gespeichert werden. Bitte Browser-Speicher prüfen.");
    }
  }

  const stats = [
    { label: "Aktive Aufträge", value: summary.active },
    { label: "Zahlungen offen / in Prüfung", value: summary.waitingPayment },
    { label: "Bereit zur Bearbeitung", value: summary.ready },
    { label: "In Arbeit / Qualitätsprüfung", value: summary.processing },
    { label: "Abgeschlossen", value: summary.completed },
  ];

  return (
    <main lang="de" className="min-h-screen bg-[#F6F7F9] text-[#0A1F44]">
      <header className="border-b border-[#0A1F44]/10 bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-5 py-5 lg:px-10">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link href="/" className="text-2xl font-bold">Elite<span className="text-[#99772B]">CV</span></Link>
            <span className="border-l border-slate-200 pl-4 text-sm font-semibold text-slate-600">Administration</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <a href="/admin/preview" className="font-semibold hover:underline">Admin-Übersicht</a>
            <Link href="/admin/interview-preview" className="font-semibold hover:underline">Interview-Werkstatt</Link>
            <Link href="/admin/talent-preview" className="font-semibold hover:underline">Talent Search</Link>
            <Link href="/#preise" className="font-medium hover:underline">Zur Angebotsseite</Link>
            <form action="/admin/preview-logout" method="post"><button type="submit" className="rounded-lg border border-slate-300 px-3 py-2 font-semibold hover:bg-slate-50">Abmelden</button></form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] px-5 pb-12 pt-8 lg:px-10">
        <section className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Auftragsübersicht</h1>
            <p className="mt-2 text-sm text-slate-600">Schweiz, Deutschland und Österreich · ausschliesslich fiktive Daten. Testdaten bleiben in diesem Browser gespeichert, bis du sie zurücksetzt.</p>
          </div>
          <button onClick={reset} type="button" className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">Testdaten zurücksetzen</button>
        </section>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5" aria-label="Länderauswahl">
            {([["all", "Alle Länder"], ["CH", "Schweiz"], ["DE", "Deutschland"], ["AT", "Österreich"]] as const).map(([key, label]) => (
              <button type="button" key={key} aria-pressed={filters.market === key} onClick={() => { setFilters((f) => ({ ...f, market: key })); setSelectedId(null); }}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${filters.market === key ? "bg-[#0A1F44] text-white" : "hover:bg-slate-100"}`}>{label}</button>
            ))}
          </div>
          <span className="text-xs font-medium text-slate-500">Kennzahlen für {filters.market === "all" ? "alle Länder" : markets[filters.market]}</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {stats.map((stat) => (
            <section key={stat.label} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-600">{stat.label}</p>
              <p className="mt-3 text-3xl font-bold tabular-nums">{stat.value}</p>
            </section>
          ))}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(["CHF", "EUR"] as const).filter((currency) => filters.market === "all" || (filters.market === "CH" ? currency === "CHF" : currency === "EUR")).map((currency) => (
            <section key={currency} className="flex flex-wrap justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
              <div>
                <p className="text-xs font-semibold text-slate-600">Simuliert bezahlt · {currency}</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-emerald-800">{formatTestAmount(currency, summary.paidCents[currency])}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-600">Offene Testbeträge</p>
                <p className="mt-2 text-xl font-semibold tabular-nums">{formatTestAmount(currency, summary.openCents[currency])}</p>
              </div>
            </section>
          ))}
        </div>

        {storageError && <p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">{storageError}</p>}
        {feedback && <p role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{feedback}</p>}

        <div className={`mt-7 grid items-start gap-5 ${selected ? "2xl:grid-cols-[minmax(0,1fr)_400px]" : ""}`}>
          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 p-5">
              <div>
                <h2 className="text-lg font-semibold">Aufträge</h2>
                <p className="mt-1 text-xs text-slate-500">{visibleOrders.length} von {marketOrders.length} Testaufträgen</p>
              </div>
              <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-600">Suchen
                  <input value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} className={"mt-1 " + field} placeholder="Auftrag, Kunde, Leistung" />
                </label>
                <label className="text-xs font-medium text-slate-600">Auftragsstatus
                  <select value={filters.work} onChange={(e) => setFilters((f) => ({ ...f, work: e.target.value as TestOrderFilters["work"] }))} className={"mt-1 " + field}>
                    <option value="all">Alle Status</option>
                    {Object.entries(WORK_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[830px] text-left text-sm">
                <thead className="border-y border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Auftrag / Kunde</th>
                    <th scope="col" className="px-3 py-3 font-semibold">Leistung</th>
                    <th scope="col" className="px-3 py-3 font-semibold">Land</th>
                    <th scope="col" className="px-3 py-3 font-semibold">Zahlung</th>
                    <th scope="col" className="px-3 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Betrag</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOrders.map((order) => (
                    <tr key={order.id} className={`border-b border-slate-100 last:border-0 ${selected?.id === order.id ? "bg-[#FFFCF5]" : "hover:bg-slate-50"}`}>
                      <td className="px-5 py-4">
                        <button type="button" aria-expanded={selected?.id === order.id} onClick={() => { setSelectedId(order.id); setFeedback(""); }} className="text-left font-semibold underline decoration-[#C9A95A] underline-offset-4 hover:text-[#896923]">{order.id}</button>
                        <p className="mt-1 text-xs text-slate-500">{order.customer} · {formatDate(order.createdAt)}</p>
                      </td>
                      <td className="max-w-52 px-3 py-4 font-medium">{order.productName}</td>
                      <td className="px-3 py-4">{order.market}</td>
                      <td className="px-3 py-4">
                        <span className={order.paymentStatus === "paid" ? "font-semibold text-emerald-800" : "font-medium text-amber-900"}>{PAYMENT_LABELS[order.paymentStatus]}</span>
                        <p className="mt-1 text-xs text-slate-500">{order.paymentChannel === "directTwint" ? "TWINT" : "Stripe"}</p>
                      </td>
                      <td className="px-3 py-4">{statusLabel(order)}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums">{formatTestAmount(order.currency, order.totalCents)}</td>
                    </tr>
                  ))}
                  {visibleOrders.length === 0 && <tr><td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">Keine passenden Testaufträge gefunden.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          {selected && (
            <aside className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#896923]">{selected.id}</p>
                  <h2 className="mt-2 text-xl font-bold">{selected.productName}</h2>
                  <p className="mt-1 text-sm text-slate-600">{selected.customer} · {markets[selected.market]}</p>
                </div>
                <button type="button" onClick={() => setSelectedId(null)} className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">Schliessen</button>
              </div>
              <div className="mt-5 grid gap-2 rounded-xl bg-slate-50 p-4 text-sm">
                <div className="flex items-center justify-between gap-2"><span>Zahlung</span><strong>{PAYMENT_LABELS[selected.paymentStatus]}</strong></div>
                <div className="flex items-center justify-between gap-2"><span>Unterlagen</span><strong>{selected.documentsReady ? "Bereit" : "Ausstehend"}</strong></div>
                <div className="flex items-center justify-between gap-2"><span>Status</span>{statusLabel(selected)}</div>
              </div>
              <section className="mt-6">
                <h3 className="font-semibold">Bestellte Leistungen</h3>
                <ul className="mt-3 space-y-3 text-sm">
                  {selected.lines.map((line) => (
                    <li key={line.name} className="flex items-start justify-between gap-3"><span>{line.name}{line.quantity > 1 ? " × " + line.quantity : ""}</span><strong className="whitespace-nowrap">{formatTestAmount(selected.currency, line.totalCents)}</strong></li>
                  ))}
                </ul>
                <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-200 pt-4"><span className="font-semibold">Gesamt</span><strong className="text-xl">{formatTestAmount(selected.currency, selected.totalCents)}</strong></div>
                <p className="mt-2 text-xs text-slate-500">Katalogversion: {selected.catalogVersion}</p>
              </section>
              {selected.plan.startsWith("interview") && (
                <Link href={`/admin/interview-preview?order=${encodeURIComponent(selected.id)}`} className="mt-5 block rounded-lg border border-[#C9A95A] bg-[#FFFCF5] px-4 py-3 text-center text-sm font-semibold hover:bg-[#F5F1E6]">Interview-Werkstatt öffnen</Link>
              )}
              <section className="mt-6 border-t border-slate-200 pt-5">
                <h3 className="font-semibold">Nächste Schritte</h3>
                {availableTestActions(selected).length ? (
                  <div className="mt-3 grid gap-2">
                    {availableTestActions(selected).map((action) => (
                      <button key={action} type="button" onClick={() => act(selected, action)} disabled={!storageReady}
                        className={`rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${action === "cancel" ? "border border-slate-200 text-slate-700 hover:bg-slate-50" : "bg-[#0A1F44] text-white hover:bg-[#12305F]"}`}>{ACTION_LABELS[action]}</button>
                    ))}
                  </div>
                ) : <p className="mt-3 text-sm text-slate-600">Keine weiteren Aktionen möglich.</p>}
                <p className="mt-3 text-xs leading-relaxed text-slate-500">Nur Testaktionen. Keine tatsächlichen Zahlungen, Freischaltungen, Stornierungen oder E-Mails.</p>
              </section>
              <section className="mt-6 border-t border-slate-200 pt-5">
                <h3 className="font-semibold">Testverlauf</h3>
                <ol className="mt-3 space-y-3">
                  {[...selected.history].reverse().map((entry, index) => (
                    <li key={entry.time + index} className="border-l-2 border-[#C9A95A]/60 pl-3">
                      <p className="text-xs text-slate-500">{formatDate(entry.time)}</p>
                      <p className="mt-1 text-sm leading-relaxed">{entry.text}</p>
                    </li>
                  ))}
                </ol>
              </section>
            </aside>
          )}
        </div>
      </div>
    </main>
  );
}
