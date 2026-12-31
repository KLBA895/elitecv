"use client";

import { useEffect, useRef, useState } from "react";
import { PricingCatalog } from "./PricingCatalog";
import OrderConfigurator from "./OrderConfigurator";
import { MARKETS, type Market, type Language } from "../lib/markets";
import type { PlanKey } from "../lib/products";
import { getProductForMarket as getEuProduct } from "../lib/eu-preview-products";
import { getPriceCents } from "../lib/pricing";
import { formatMarketPrice } from "../lib/order-pricing";

interface DachHomeOffersProps {
  language: Language;
  market: Market;
  allowMarketSelection: boolean;
  onMarketChange: (market: Market) => void;
  publicCatalogOnly?: boolean;
}

export default function EuPreviewOffers({
  language,
  market,
  allowMarketSelection,
  onMarketChange,
  publicCatalogOnly = false,
}: DachHomeOffersProps) {
  const [plan, setPlan] = useState<PlanKey | null>(null);
  const de = language === "de";
  const orderPanel = useRef<HTMLDivElement>(null);
  const [selectionRevision, setSelectionRevision] = useState(0);
  const [mode, setMode] = useState<"catalog" | "test" | "live">("catalog");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/orders/eu-release-status", {cache:"no-store",signal:controller.signal})
      .then(r => r.ok ? r.json() : null)
      .then(r => {
        if (!controller.signal.aborted && ["catalog","test","live"].includes(r?.mode)) setMode(r.mode);
      }).catch(() => {});
    return () => controller.abort();
  }, [market]);
  const liveCheckout = mode === "live";
  const effectiveCatalogOnly = publicCatalogOnly || mode === "catalog";

  // Scroll only after React has committed the selected plan and its next step.
  // Keep the same target in catalog, test and live modes, including re-selection.
  useEffect(() => {
    if (plan && selectionRevision > 0) {
      orderPanel.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [plan, selectionRevision, effectiveCatalogOnly]);

  function selectPlan(nextPlan: PlanKey | null) {
    setPlan(nextPlan);
    if (nextPlan) setSelectionRevision(n => n + 1);
  }

  const selectedName = plan ? getEuProduct(market, plan).name[language] : "";
  const selectedPrice = plan ? formatMarketPrice(market, getPriceCents(market, plan)) : "";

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
                if (allowMarketSelection && (nextMarket === "DE" || nextMarket === "AT")) {
                  setPlan(null);
                  onMarketChange(nextMarket);
                }
              }}
              className="rounded-lg border border-[#0A1F44]/20 bg-white p-3"
            >
              <option value="DE">{de ? "Deutschland" : "Germany"} · EUR</option>
              <option value="AT">{de ? "Österreich" : "Austria"} · EUR</option>
            </select>
          </label>
          ) : (
            <div className="rounded-lg border border-[#C9A95A]/40 bg-white px-4 py-3 text-sm">
              <p className="font-semibold">{MARKETS[market].domain} · {MARKETS[market].currency}</p>
              <p className="mt-1 text-xs text-[#0A1F44]/65">{liveCheckout ? (de ? "Markt" : "Market") : (de ? "Vorschaumarkt" : "Preview market")}</p>
            </div>
          )}
          <p className="flex-1 text-sm text-[#0A1F44]/75">
            {effectiveCatalogOnly
              ? (de
                ? "Die dargestellten Preise stammen aus dem zentralen Angebotskatalog. Für eine verbindliche Bestellung kontaktieren Sie uns bitte; der neue Checkout wird separat freigegeben."
                : "Displayed prices come from the central service catalogue. Please contact us for a binding order; the new checkout will be enabled separately.")
              : liveCheckout ? (de ? "Verbindliche Bestellung mit sicherer Dokumentenübertragung und Stripe-Zahlung." : "Place your order with secure document transfer and Stripe payment.") : (de
                ? "DE-/AT-Testvorschau. Nur die Leistungsauswahl und der EUR-Preis werden serverseitig geprüft. Keine Kundendaten, Dateien oder Zahlungen."
                : "DE/AT test preview. Only service options and EUR prices are validated server-side. No customer data, files or payments.")}
          </p>
        </div>
      </header>
      <PricingCatalog
        market={market}
        language={language}
        selectedPlan={plan}
        onSelectPlan={selectPlan}
        liveCheckout={liveCheckout}
        euCheckout={true}
      />
      <div id="auftrag" ref={orderPanel} className="scroll-mt-24">
      {effectiveCatalogOnly ? (
        <div className="mt-8 rounded-2xl border border-[#C9A95A]/40 bg-[#FFFCF5] p-6" aria-live="polite">
          {plan && (
            <div className="mb-4 rounded-xl border border-[#C9A95A]/40 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#0A1F44]/65">{de ? "Ihre gewählte Leistung" : "Your selected service"}</p>
              <p className="mt-1 text-lg font-semibold">{selectedName} · {selectedPrice}</p>
            </div>
          )}
          <h3 className="text-xl font-semibold">{de ? "Individuelles Angebot anfragen" : "Request an individual offer"}</h3>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#0A1F44]/75">
            {de
              ? "Der Online-Checkout ist derzeit noch nicht freigeschaltet. Sie können eine unverbindliche Anfrage stellen. Es wird keine Zahlung ausgelöst."
              : "Online checkout is not yet enabled. You can send a non-binding enquiry. No payment will be initiated."}
          </p>
          <a href="/kontakt" className="mt-5 inline-flex rounded-xl bg-[#0A1F44] px-5 py-3 text-sm font-semibold text-white hover:bg-[#17345f]">
            {de ? "Unverbindlich anfragen" : "Request information"}
          </a>
        </div>
      ) : (
        plan && <OrderConfigurator key={market + ":" + plan + ":" + mode} market={market} language={language} plan={plan} liveCheckout={liveCheckout} euCheckout={true} />
      )}
      </div>
    </section>
  );
}
