"use client";

import { useState } from "react";
import { Briefcase, MessageCircle } from "lucide-react";
import { FaFileAlt, FaLinkedin } from "react-icons/fa";
import OrderConfigurator from "./OrderConfigurator";
import { type Market, type Language, MARKETS } from "../lib/markets";
import { getPriceCents } from "../lib/pricing";
import { getProductForMarket, type PlanKey } from "../lib/products";
import { formatMarketPrice } from "../lib/order-pricing";
import { getProductForMarket as getEuProduct } from "../lib/eu-preview-products";

interface PricingCatalogProps {
  market: Market;
  language: Language;
  selectedPlan: PlanKey | null;
  onSelectPlan: (plan: PlanKey | null) => void;
  liveCheckout?: boolean;
  euCheckout?: boolean;
}

type GroupId = "generator" | "cv" | "linkedin" | "interview";

const groups: {
  id: GroupId;
  title: Record<Language, string>;
  description: Record<Language, string>;
  keys: readonly PlanKey[];
}[] = [
    {
      id: "generator",
      title: { de: "CV selbst erstellen", en: "Create your own CV" },
      description: {
        de: "KI-gestützter Generator mit professionellen Layouts und PDF-Export.",
        en: "AI-assisted CV generator with professional layouts and PDF export.",
      },
      keys: ["generatorProfessional", "generatorExecutive"],
    },
    {
      id: "cv",
      title: { de: "CV erstellen lassen", en: "Professional CV services" },
      description: {
        de: "Persönliche CV-Analyse, Optimierung und strategische Positionierung.",
        en: "Personal CV review, optimization and strategic positioning.",
      },
      keys: ["basic", "professional", "premium", "elite"],
    },
    {
      id: "linkedin",
      title: { de: "LinkedIn optimieren", en: "Optimize your LinkedIn" },
      description: {
        de: "Professionelle Positionierung und Sichtbarkeit bei Recruitern.",
        en: "Professional positioning and visibility to recruiters.",
      },
      keys: ["linkedinCheck", "linkedin"],
    },
    {
      id: "interview",
      title: { de: "Interview & Coaching", en: "Interview & Coaching" },
      description: {
        de: "Individuelle Vorbereitung, realistische Simulation und Feedback.",
        en: "Personal preparation, realistic mock interviews and feedback.",
      },
      keys: ["interviewPreparation", "interviewSimulation", "interviewSimulationAnalysis", "interviewBundle"],
    },
  ];

const groupIcons = {
  generator: FaFileAlt,
  cv: Briefcase,
  linkedin: FaLinkedin,
  interview: MessageCircle,
};

export function PricingCatalog({
  market,
  language,
  selectedPlan,
  onSelectPlan,
  liveCheckout = false,
  euCheckout = false,
}: PricingCatalogProps) {
  const de = language === "de";
  const [activeGroup, setActiveGroup] = useState<GroupId | null>(
    selectedPlan ? groups.find((group) => group.keys.includes(selectedPlan))?.id ?? null : null
  );

  const group = groups.find((item) => item.id === activeGroup);
  const price = (key: Parameters<typeof getPriceCents>[1]) =>
    formatMarketPrice(market, getPriceCents(market, key));

  function chooseGroup(id: GroupId) {
    if (id !== activeGroup) onSelectPlan(null);
    setActiveGroup(id);
    requestAnimationFrame(() => {
      document.getElementById("dach-packages")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <div className="space-y-8 text-[#0A1F44]">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map((item) => {
          const active = item.id === activeGroup;
          const Icon = groupIcons[item.id];
          const from = Math.min(...item.keys.map((key) => getPriceCents(market, key)));
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              aria-controls="dach-packages"
              onClick={() => chooseGroup(item.id)}
              className={`flex min-h-56 flex-col items-start rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#C9A95A] focus-visible:outline-2 focus-visible:outline-[#0A1F44] ${active ? "border-[#C9A95A] ring-1 ring-[#C9A95A]/50" : "border-[#0A1F44]/10"}`}
            >
              <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#C9A95A]/15 text-[#99772B]" aria-hidden="true">
                <Icon size={23} />
              </span>
              <span className="text-lg font-semibold">{item.title[language]}</span>
              <span className="mt-2 flex-1 text-sm leading-relaxed text-[#0A1F44]/70">{item.description[language]}</span>
              <span className="mt-4 text-xl font-bold">{de ? "Ab" : "From"} {formatMarketPrice(market, from)}</span>
              <span className={`mt-4 block w-full rounded-lg border px-3 py-2 text-center text-sm font-semibold ${active ? "border-[#0A1F44] bg-[#0A1F44] text-white" : "border-[#C9A95A] text-[#0A1F44]"}`}>
                {active ? (de ? "Ausgewählt" : "Selected") : (de ? "Angebote ansehen" : "View services")}
              </span>
            </button>
          );
        })}
      </div>

      <section id="dach-packages" className="scroll-mt-28" aria-label={de ? "Paketauswahl" : "Package selection"}>
        {group && (
          <>
            <h3 className="mb-5 text-2xl font-semibold">{group.title[language]}</h3>
            <div className={`grid gap-5 sm:grid-cols-2 ${group.keys.length > 2 ? "xl:grid-cols-4" : ""}`}>
              {group.keys.map((key) => {
                const item = euCheckout && market !== "CH" ? getEuProduct(market, key) : getProductForMarket(market, key);
                const blocked = (euCheckout || (market === "CH" && liveCheckout)) && key === "generatorExecutive";
                const active = selectedPlan === key;
                const generator = key === "generatorProfessional" || key === "generatorExecutive";

                return (
                  <article key={key} className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm ${active ? "border-[#C9A95A] ring-1 ring-[#C9A95A]/50" : "border-[#0A1F44]/10"}`}>
                    <h4 className="text-base font-semibold">{item.name[language]}</h4>
                    <p className="mt-3 text-3xl font-bold">{price(key)}</p>
                    {key === "interviewBundle" && (
                      <p className="mt-2 text-sm font-medium text-emerald-700">
                        {de ? "Preisvorteil: " : "You save: "}
                        {formatMarketPrice(market, getPriceCents(market, "interviewPreparation") + getPriceCents(market, "interviewSimulationAnalysis") - getPriceCents(market, "interviewBundle"))}
                      </p>
                    )}
                    <ul className="mt-5 space-y-2 text-sm text-[#0A1F44]/80">
                      {item.details.slice(0, 3).map((detail) => (
                        <li key={detail.en} className="flex gap-2"><span aria-hidden="true" className="font-bold text-[#99772B]">✓</span><span>{detail[language]}</span></li>
                      ))}
                    </ul>
                    {item.details.length > 3 && (
                      <details className="mt-3 text-sm text-[#0A1F44]/80">
                        <summary className="cursor-pointer font-medium underline decoration-[#C9A95A] underline-offset-4">{de ? "Weitere Leistungen" : "More details"}</summary>
                        <ul className="mt-3 space-y-2">
                          {item.details.slice(3).map((detail) => (
                            <li key={detail.en} className="flex gap-2"><span aria-hidden="true" className="font-bold text-[#99772B]">✓</span><span>{detail[language]}</span></li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {item.note && (
                      <p className="mt-4 text-xs leading-relaxed text-[#0A1F44]/75">
                        {item.note[language]}{generator && ` (+ ${price("generatorEnglish")})`}
                      </p>
                    )}
                    <div className="flex-1" />
                    <button
                      type="button"
                      aria-pressed={active}
                      disabled={blocked}
                      onClick={() => !blocked && onSelectPlan(key)}
                      className={`mt-5 rounded-xl px-4 py-3 text-sm font-semibold transition ${active ? "bg-[#0A1F44] text-white" : "border border-[#C9A95A] hover:bg-[#FFFCF5]"}`}
                    >
                      {blocked ? (de ? "Noch nicht verfügbar" : "Not available yet") : active ? (de ? "Ausgewählt" : "Selected") : (de ? "Leistung auswählen" : "Select service")}
                    </button>
                  </article>
                );
              })}
            </div>
            <p className="mt-5 text-sm text-[#0A1F44]/65">
              {de ? "Passende Zusatzleistungen und deren Preise sehen Sie nach der Paketauswahl im Buchungsformular." : "Available add-ons and their prices appear in the order form after you select a package."}
            </p>
          </>
        )}
      </section>
    </div>
  );
}

export function PricingPreview() {
  const [market, setMarket] = useState<Market>("CH");
  const [language, setLanguage] = useState<Language>("de");
  const [selectedPlan, setSelectedPlan] = useState<PlanKey | null>(null);

  return (
    <main className="min-h-screen bg-[#F8F8F7] text-[#0A1F44]">
      <div className="mx-auto max-w-7xl px-5 py-10 md:px-10">
        <header className="mb-10 space-y-5">
          <p className="text-2xl font-bold">
            Elite<span className="text-[#99772B]">CV</span>
          </p>
          <h1 className="text-3xl font-semibold">
            {language === "de" ? "DACH – Angebotsvorschau" : "DACH – Service Preview"}
          </h1>
          <p className="text-sm">
            {language === "de"
              ? "Lokaler Test. Keine Bestellung und keine Zahlung möglich."
              : "Local test. No orders or payments are possible."}
          </p>
          <div className="flex flex-wrap gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium">
              {language === "de" ? "Markt" : "Market"}
              <select
                className="rounded-lg border border-[#0A1F44]/20 bg-white p-3"
                value={market}
                onChange={(e) => setMarket(e.target.value as Market)}
              >
                <option value="CH">Schweiz · CHF</option>
                <option value="DE">Deutschland · EUR</option>
                <option value="AT">Österreich · EUR</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm font-medium">
              {language === "de" ? "Sprache" : "Language"}
              <select
                className="rounded-lg border border-[#0A1F44]/20 bg-white p-3"
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
              >
                <option value="de">Deutsch</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>

          <p className="rounded-xl border border-[#C9A95A]/40 bg-[#FFFCF5] p-4">
            {MARKETS[market].domain}
            {selectedPlan && (
              <> · {getProductForMarket(market, selectedPlan).name[language]} · <strong>{formatMarketPrice(market, getPriceCents(market, selectedPlan))}</strong></>
            )}
          </p>
        </header>

        <PricingCatalog
          market={market}
          language={language}
          selectedPlan={selectedPlan}
          onSelectPlan={(plan) => {
            setSelectedPlan(plan);
            if (plan) requestAnimationFrame(() => {
              document.getElementById("preview-order")?.scrollIntoView({ behavior: "smooth", block: "start" });
            });
          }}
        />

        <div id="preview-order" className="scroll-mt-10">
          {selectedPlan && (
            <OrderConfigurator key={selectedPlan} market={market} language={language} plan={selectedPlan} />
          )}
        </div>
      </div>
    </main>
  );
}
