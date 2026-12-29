"use client";

import { useEffect, useState } from "react";
import { PricingCatalog } from "./PricingCatalog";
import OrderConfigurator from "./OrderConfigurator";
import { MARKETS, type Market, type Language } from "../lib/markets";
import type { PlanKey } from "../lib/products";

interface DachHomeOffersProps {
  language: Language;
  market: Market;
  allowMarketSelection: boolean;
  onMarketChange: (market: Market) => void;
  publicCatalogOnly?: boolean;
}

export default function DachHomeOffers({
  language,
  market,
  allowMarketSelection,
  onMarketChange,
  publicCatalogOnly = false,
}: DachHomeOffersProps) {
  const [plan, setPlan] = useState<PlanKey | null>(null);
  const de = language === "de";
  const [mode, setMode] = useState<"catalog" | "test" | "live">(
    process.env.NODE_ENV === "development" ? "test" : "catalog"
  );
  useEffect(() => {
    if (market !== "CH") return;
    const controller = new AbortController();
    fetch("/api/orders/ch-release-status", {cache:"no-store", signal:controller.signal})
      .then(r => r.ok ? r.json() : null)
      .then(r => {
        if (!controller.signal.aborted && (r?.mode === "test" || r?.mode === "live" || r?.mode === "catalog")) setMode(r.mode);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [market]);
  const liveCheckout = market === "CH" && mode === "live";
  const effectiveCatalogOnly = publicCatalogOnly || (market === "CH" && mode === "catalog");

  function selectPlan(nextPlan: PlanKey | null) {
    setPlan(nextPlan);
    if (nextPlan && !effectiveCatalogOnly) requestAnimationFrame(() => {
      document.getElementById("auftrag")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  return (
    <section id="preise" className="mx-auto w-full max-w-7xl px-6 pb-20 pt-6">
      <header className="mb-9 space-y-4">
        <h2 className="text-3xl font-semibold tracking-[-0.02em]">
          {de ? "Leistungen & Preise" : "Services & Pricing"}
        </h2>
        <p className="text-[#0A1F44]/70">
          {de
            ? "Wählen Sie Ihre CV-, LinkedIn- oder Interview-Leistung und passende Zusatzoptionen."
            : "Choose your CV, LinkedIn or interview service and optional add-ons."}
        </p>
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#C9A95A]/40 bg-[#FFFCF5] p-4">
          {allowMarketSelection ? (
          <label className="flex flex-col gap-1 text-sm font-medium">
            {de ? "Testmarkt" : "Test market"}
            <select
              value={market}
              onChange={(event) => {
                const nextMarket = event.target.value;
                if (allowMarketSelection && (nextMarket === "CH" || nextMarket === "DE" || nextMarket === "AT")) {
                  setPlan(null);
                  onMarketChange(nextMarket);
                }
              }}
              className="rounded-lg border border-[#0A1F44]/20 bg-white p-3"
            >
              <option value="CH">{de ? "Schweiz" : "Switzerland"} · CHF</option>
              <option value="DE">{de ? "Deutschland" : "Germany"} · EUR</option>
              <option value="AT">{de ? "Österreich" : "Austria"} · EUR</option>
            </select>
          </label>
          ) : (
            <div className="rounded-lg border border-[#C9A95A]/40 bg-white px-4 py-3 text-sm">
              <p className="font-semibold">{MARKETS[market].domain} · {MARKETS[market].currency}</p>
              <p className="mt-1 text-xs text-[#0A1F44]/65">{de ? "Serverseitig festgelegter Markt" : "Server-resolved market"}</p>
            </div>
          )}
          <p className="flex-1 text-sm text-[#0A1F44]/75">
            {effectiveCatalogOnly
              ? (de
                ? "Die dargestellten Preise stammen aus dem zentralen Angebotskatalog. Für eine verbindliche Bestellung kontaktieren Sie uns bitte; der neue Checkout wird separat freigegeben."
                : "Displayed prices come from the central service catalogue. Please contact us for a binding order; the new checkout will be enabled separately.")
              : liveCheckout ? (de ? "Verbindliche Bestellung mit sicherer Dokumentenübertragung und Stripe-Zahlung." : "Place your order with secure document transfer and Stripe payment.") : (de
                ? "Lokale DACH-Vorschau. Nur die Leistungsauswahl wird auf dem lokalen Server geprüft. Keine Kundendaten, Dateien oder Zahlungen."
                : "Local DACH preview. Only service options are checked on the local server. No customer data, files or payments.")}
          </p>
        </div>
      </header>
      <PricingCatalog
        market={market}
        language={language}
        selectedPlan={plan}
        onSelectPlan={selectPlan}
        liveCheckout={liveCheckout}
      />
      {effectiveCatalogOnly ? (
        <div className="mt-8 rounded-2xl border border-[#C9A95A]/40 bg-[#FFFCF5] p-6">
          <h3 className="text-xl font-semibold">{de ? "Individuelles Angebot anfragen" : "Request an individual offer"}</h3>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#0A1F44]/75">
            {de
              ? "Wählen Sie zunächst die gewünschte Leistung aus. Für die verbindliche Bestellung, die sichere Übermittlung Ihrer Unterlagen und die Zahlungsabwicklung stimmen wir den nächsten Schritt persönlich mit Ihnen ab."
              : "Select the service you are interested in. We will coordinate the binding order, secure document transfer and payment process with you personally."}
          </p>
          <a href="/kontakt" className="mt-5 inline-flex rounded-xl bg-[#0A1F44] px-5 py-3 text-sm font-semibold text-white hover:bg-[#17345f]">
            {de ? "Kontakt aufnehmen" : "Contact us"}
          </a>
        </div>
      ) : (
        <div id="auftrag" className="scroll-mt-24">
          {plan && (
            <OrderConfigurator key={market + ":" + plan + ":" + mode} market={market} language={language} plan={plan} liveCheckout={liveCheckout} />
          )}
        </div>
      )}
    </section>
  );
}
