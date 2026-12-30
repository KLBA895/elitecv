import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMarketFromHost, MARKETS, type Market, type Language } from "../../lib/markets";
import { resolveRequestMarket } from "../../lib/market-request";
import { getMarketGuides, type GuideKey } from "../../lib/market-guides";

export const metadata: Metadata = {
  title: "EliteCV – Ratgeber-Vorschau",
  description: "Lokale Ratgeber-Vorschau für die Schweiz, Deutschland und Österreich.",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  alternates: { canonical: null },
  openGraph: null,
  twitter: null,
};

type SearchParams = Promise<{
  marketHost?: string | string[];
  lang?: string | string[];
  topic?: string | string[];
}>;

const marketNames: Record<Market, Record<Language, string>> = {
  CH: { de: "Schweiz", en: "Switzerland" },
  DE: { de: "Deutschland", en: "Germany" },
  AT: { de: "Österreich", en: "Austria" },
};

const shortLabels: Record<GuideKey, Record<Language, string>> = {
  lebenslauf: { de: "Lebenslauf", en: "CV" },
  anschreiben: { de: "Bewerbungsschreiben", en: "Cover letter" },
  ats: { de: "ATS-Optimierung", en: "ATS optimization" },
  linkedin: { de: "LinkedIn", en: "LinkedIn" },
  interview: { de: "Interview", en: "Interview" },
  zeugnisse: { de: "Zeugnisse", en: "References" },
};

function guideHref(
  market: Market,
  language: Language,
  topic: GuideKey | undefined,
  canSimulate: boolean,
) {
  const query = new URLSearchParams({ lang: language });
  if (canSimulate) query.set("marketHost", "www." + MARKETS[market].domain);
  if (topic) query.set("topic", topic);
  return "/dach-ratgeber?" + query.toString();
}

export default async function DachGuidePage({ searchParams }: { searchParams: SearchParams }) {
  // The new guides must not go live before the market rollout is approved.
  if (process.env.NODE_ENV !== "development" && process.env.VERCEL_ENV !== "preview") notFound();

  const query = await searchParams;
  const actualMarket = resolveRequestMarket(await headers());
  const canSimulate = actualMarket === null;
  let simulatedMarket: Market | null = null;

  if (canSimulate && query.marketHost !== undefined) {
    if (typeof query.marketHost !== "string") notFound();
    simulatedMarket = getMarketFromHost(query.marketHost);
    if (!simulatedMarket) notFound();
  }

  const market = actualMarket ?? simulatedMarket ?? "CH";
  if (query.lang !== undefined && query.lang !== "de" && query.lang !== "en") {
    notFound();
  }
  const language: Language = query.lang === "en" ? "en" : "de";
  const de = language === "de";
  const country = marketNames[market][language];
  const guides = getMarketGuides(market, language);

  const selectedGuide = guides.find((guide) => guide.key === query.topic);
  if (query.topic !== undefined && !selectedGuide) notFound();

  const homeQuery = new URLSearchParams({ lang: language });
  if (canSimulate) homeQuery.set("marketHost", "www." + MARKETS[market].domain);
  const homeHref = "/?" + homeQuery.toString();
  const overviewHref = guideHref(market, language, undefined, canSimulate);
  const linkFor = (topic?: GuideKey) => guideHref(market, language, topic, canSimulate);
  const focusClass = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#99772B]";

  return (
    <main lang={language} className="min-h-screen bg-[#F8F8F7] text-[#0A1F44]">
      <header className="border-b border-[#0A1F44]/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <Link href={homeHref} prefetch={false} className={`text-2xl font-bold ${focusClass}`}>
            Elite<span className="text-[#99772B]">CV</span>
          </Link>
          <div className="flex flex-wrap items-center gap-4">
            <Link href={homeHref} prefetch={false} className={`text-sm font-medium hover:underline ${focusClass}`}>
              {de ? "Zur Startseite" : "Back to home"}
            </Link>
            <nav aria-label={de ? "Sprache" : "Language"} className="flex rounded-full border border-slate-200 bg-white p-1">
              {(["de", "en"] as const).map((lang) => (
                <Link
                  key={lang}
                  href={guideHref(market, lang, selectedGuide?.key, canSimulate)}
                  prefetch={false}
                  hrefLang={lang}
                  aria-current={lang === language ? "page" : undefined}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${lang === language ? "bg-[#0A1F44] text-white" : "hover:bg-slate-100"} ${focusClass}`}
                >
                  {lang.toUpperCase()}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 pb-16 pt-7 sm:px-8 sm:pt-10">
        <section className="mb-7 rounded-xl border border-[#C9A95A]/40 bg-[#FFFCF5] px-4 py-4 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
          <div>
            <p className="text-sm font-semibold">{de ? "Lokale Ratgeber-Vorschau" : "Local guide preview"}</p>
            <p className="mt-1 text-xs text-slate-600">{MARKETS[market].domain} · {country} · {de ? "Noch nicht veröffentlicht" : "Not published"}</p>
          </div>
          {canSimulate && (
            <nav aria-label={de ? "Testmarkt" : "Preview market"} className="mt-3 flex flex-wrap gap-2 sm:mt-0">
              {(["CH", "DE", "AT"] as const).map((item) => (
                <Link
                  key={item}
                  href={guideHref(item, language, selectedGuide?.key, true)}
                  prefetch={false}
                  aria-current={market === item ? "page" : undefined}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium ${market === item ? "border-[#0A1F44] bg-[#0A1F44] text-white" : "border-slate-200 bg-white hover:border-[#C9A95A]"} ${focusClass}`}
                >
                  {marketNames[item][language]}
                </Link>
              ))}
            </nav>
          )}
        </section>

        {!selectedGuide ? (
          <>
            <section className="mb-8 max-w-3xl">
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {de ? "Bewerbungs- und Karriereratgeber" : "Application and career guides"}
              </h1>
              <p className="mt-3 text-lg leading-relaxed text-slate-600">
                {de
                  ? `Praktische Tipps für Ihre Bewerbung und berufliche Entwicklung – abgestimmt auf den Arbeitsmarkt ${market === "CH" ? "in der Schweiz" : "in " + country}.`
                  : `Practical application and career advice tailored to the job market in ${country}.`}
              </p>
            </section>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {guides.map((guide) => (
                <Link
                  key={guide.key}
                  href={linkFor(guide.key)}
                  prefetch={false}
                  className={`group flex min-h-52 flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-[#C9A95A] hover:shadow-md ${focusClass}`}
                >
                  <span className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#896923]">
                    {shortLabels[guide.key][language]}
                  </span>
                  <h2 className="text-xl font-semibold leading-snug">{guide.title}</h2>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">{guide.summary}</p>
                  <span className="mt-6 flex items-center gap-2 text-sm font-semibold text-[#0A1F44] group-hover:underline">
                    {de ? "Ratgeber lesen" : "Read guide"} <span aria-hidden="true">→</span>
                  </span>
                </Link>
              ))}
            </div>
          </>
        ) : (
          <>
            <nav aria-label={de ? "Ratgeber-Navigation" : "Guide navigation"} className="mb-6">
              <Link href={overviewHref} prefetch={false} className={`text-sm font-semibold hover:underline ${focusClass}`}>
                <span aria-hidden="true">← </span>{de ? "Alle Ratgeber" : "All guides"}
              </Link>
            </nav>

            <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_300px]">
              <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
                <p className="mb-3 text-sm font-semibold text-[#896923]">{shortLabels[selectedGuide.key][language]} · {country}</p>
                <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{selectedGuide.title}</h1>
                <p className="mt-4 border-b border-slate-200 pb-7 text-lg leading-relaxed text-slate-600">{selectedGuide.summary}</p>
                <div className="mt-8 space-y-8">
                  {selectedGuide.sections.map((section, index) => (
                    <section
                      key={section.heading}
                      className={index === selectedGuide.sections.length - 1 ? "rounded-xl border border-[#C9A95A]/40 bg-[#FFFCF5] p-5" : ""}
                    >
                      <h2 className="mb-3 text-xl font-semibold">{section.heading}</h2>
                      <p className="leading-7 text-slate-700">{section.text}</p>
                    </section>
                  ))}
                </div>

                <section className="mt-9 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
                  <h2 className="text-xl font-semibold">{de ? "Ihre Checkliste" : "Your checklist"}</h2>
                  <ul className="mt-4 space-y-3">
                    {selectedGuide.checklist.map((item) => (
                      <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-slate-700">
                        <span aria-hidden="true" className="font-bold text-[#896923]">✓</span>{item}
                      </li>
                    ))}
                  </ul>
                </section>

                {selectedGuide.sources.length > 0 && (
                  <section className="mt-8 border-t border-slate-200 pt-6">
                    <h2 className="text-sm font-semibold">{de ? "Weitere Informationen" : "Further information"}</h2>
                    <ul className="mt-3 space-y-2">
                      {selectedGuide.sources.map((source) => (
                        <li key={source.url}>
                          <a href={source.url} target="_blank" rel="noopener noreferrer" className={`text-sm text-slate-700 underline underline-offset-4 hover:text-[#0A1F44] ${focusClass}`}>
                            {source.label}<span aria-hidden="true"> ↗</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </article>

              <aside className="space-y-5">
                <nav aria-label={de ? "Weitere Ratgeber" : "More guides"} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="mb-4 font-semibold">{de ? "Ratgeber-Themen" : "Guide topics"}</h2>
                  <ul className="space-y-1">
                    {guides.map((guide) => (
                      <li key={guide.key}>
                        <Link
                          href={linkFor(guide.key)}
                          prefetch={false}
                          aria-current={guide.key === selectedGuide.key ? "page" : undefined}
                          className={`block rounded-lg px-3 py-2.5 text-sm ${guide.key === selectedGuide.key ? "bg-[#F5F1E6] font-semibold" : "hover:bg-slate-50"} ${focusClass}`}
                        >
                          {guide.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
                <section className="rounded-2xl bg-[#0A1F44] p-6 text-white">
                  <h2 className="text-xl font-semibold">{de ? "Individuelle Unterstützung" : "Personalized support"}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-200">
                    {de ? "Entdecken Sie die passenden EliteCV-Leistungen für Ihre beruflichen Ziele." : "Explore the EliteCV services that match your career goals."}
                  </p>
                  <Link href={homeHref + "#preise"} prefetch={false} className="mt-5 block rounded-lg border border-[#C9A95A] bg-white px-4 py-3 text-center text-sm font-semibold text-[#0A1F44] hover:bg-[#FFFCF5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                    {de ? "Leistungen ansehen" : "Explore services"}
                  </Link>
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
