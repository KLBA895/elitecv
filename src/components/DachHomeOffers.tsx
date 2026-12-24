"use client";

import { useState } from "react";
import { PricingCatalog } from "./PricingCatalog";
import OrderConfigurator from "./OrderConfigurator";
import { MARKETS, type Market, type Language } from "../lib/markets";
import type { PlanKey } from "../lib/products";

interface DachHomeOffersProps {
  language: Language;
  market: Market;
  allowMarketSelection: boolean;
  onMarketChange: (market: Market) => void;
}

export default function DachHomeOffers({
  language,
  market,
  allowMarketSelection,
  onMarketChange,
}: DachHomeOffersProps) {
  const [plan, setPlan] = useState<PlanKey | null>(null);
  const de = language === "de";

  function selectPlan(nextPlan: PlanKey | null) {
    setPlan(nextPlan);
    if (nextPlan) requestAnimationFrame(() => {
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
            {de
              ? "Lokale DACH-Vorschau. Nur die Leistungsauswahl wird auf dem lokalen Server geprüft. Keine Kundendaten, Dateien oder Zahlungen."
              : "Local DACH preview. Only service options are checked on the local server. No customer data, files or payments."}
          </p>
        </div>
      </header>
      <PricingCatalog
        market={market}
        language={language}
        selectedPlan={plan}
        onSelectPlan={selectPlan}
      />
      <div id="auftrag" className="scroll-mt-24">
        {plan && (
          <OrderConfigurator key={market + ":" + plan} market={market} language={language} plan={plan} />
        )}
      </div>
    </section>
  );
}
