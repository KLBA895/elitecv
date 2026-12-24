"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { Market } from "../lib/markets";
import {
  buildInterviewGuide, EMPTY_INTERVIEW, SAMPLE_INTERVIEW,
  type InterviewGuide, type InterviewInput,
} from "../lib/interview-preview";

const field = "mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-[#99772B]";
const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7";

function List({ items }: { items: string[] }) {
  return <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-700">{items.map((item, i) => <li key={i} className="flex gap-2"><span className="font-bold text-[#99772B]" aria-hidden="true">•</span><span>{item}</span></li>)}</ul>;
}

export default function InterviewWorkspacePreview({ initialMarket, orderRef }: { initialMarket: Market; orderRef?: string }) {
  const [input, setInput] = useState<InterviewInput>({ ...EMPTY_INTERVIEW, market: initialMarket });
  const [guide, setGuide] = useState<InterviewGuide | null>(null);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState<number[]>([]);
  const change = <K extends keyof InterviewInput>(key: K, value: InterviewInput[K]) => {
    setInput((previous) => ({ ...previous, [key]: value }));
    setGuide(null);
    setChecked([]);
    setError("");
  };
  const de = guide?.language !== "en";
  const t = (german: string, english: string) => de ? german : english;

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      setGuide(buildInterviewGuide(input));
      setChecked([]);
      requestAnimationFrame(() => document.getElementById("interview-result")?.scrollIntoView({ behavior: "smooth" }));
    } catch {
      setError("Bitte Unternehmen, Zielposition, Stellenanforderungen und Erfahrungsbeispiele vollständig angeben.");
    }
  }

  function loadSample() {
    setInput({ ...SAMPLE_INTERVIEW, market: initialMarket });
    setGuide(null);
    setError("");
    setChecked([]);
  }

  const back = orderRef ? "/admin/dach-preview?order=" + encodeURIComponent(orderRef) : "/admin/dach-preview";

  return (
    <main className="min-h-screen bg-[#F6F7F9] text-[#0A1F44] print:bg-white">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div className="flex items-center gap-4">
            <Link href={back} className="text-2xl font-bold">Elite<span className="text-[#99772B]">CV</span></Link>
            <span className="border-l border-slate-200 pl-4 text-sm text-slate-600">Administration</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <a href="/admin/preview" className="font-semibold hover:underline">Admin-Übersicht</a>
            <Link href={back} className="font-semibold hover:underline">Zur Auftragsübersicht</Link>
            <form action="/admin/preview-logout" method="post"><button type="submit" className="rounded-lg border border-slate-300 px-3 py-2 font-semibold hover:bg-slate-50">Abmelden</button></form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 print:p-0">
        <section className="mb-6 flex flex-wrap items-end justify-between gap-4 print:hidden">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-[#896923]">Interne Testvorschau {orderRef ? "· " + orderRef : ""}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Interview-Werkstatt</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">Erstelle einen individuellen Gesprächsleitfaden mit fiktiven Profil- und Stellenangaben. Die Vorschau arbeitet regelbasiert im Browser, ohne KI, Internetrecherche oder Speicherung der Eingaben.</p>
          </div>
          <button type="button" onClick={loadSample} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">Fiktiven Beispielfall laden</button>
        </section>
        <div className="grid items-start gap-6 print:block lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <form onSubmit={generate} className={panel + " space-y-6 print:hidden"}>
            <div className="grid grid-cols-2 gap-4">
              <label className="text-sm font-semibold">Zielmarkt
                <select className={field} value={input.market} onChange={(e) => change("market", e.target.value as Market)} disabled={!!orderRef}>
                  <option value="CH">Schweiz</option><option value="DE">Deutschland</option><option value="AT">Österreich</option>
                </select>
              </label>
              <label className="text-sm font-semibold">Interviewsprache
                <select className={field} value={input.language} onChange={(e) => change("language", e.target.value as InterviewInput["language"])}>
                  <option value="de">Deutsch</option><option value="en">English</option>
                </select>
              </label>
            </div>
            <fieldset className="space-y-4 border-t border-slate-200 pt-5">
              <legend className="text-base font-semibold">Unternehmen & Zielposition</legend>
              <label className="block text-sm font-medium">Unternehmen (Test)
                <input className={field} required maxLength={120} value={input.company} onChange={(e) => change("company", e.target.value)} placeholder="Fiktives Unternehmen" />
              </label>
              <label className="block text-sm font-medium">Zielposition
                <input className={field} required maxLength={120} value={input.position} onChange={(e) => change("position", e.target.value)} placeholder="z. B. Projektleitung Technik" />
              </label>
              <label className="block text-sm font-medium">Branche, Produkte, aktuelle Schwerpunkte (optional)
                <textarea className={field} rows={3} maxLength={1600} value={input.companyContext} onChange={(e) => change("companyContext", e.target.value)} placeholder="Eigene fiktive oder bereits geprüfte Informationen" />
              </label>
              <label className="block text-sm font-medium">Wichtigste Stellenanforderungen
                <textarea className={field} rows={5} required maxLength={2400} value={input.requirements} onChange={(e) => change("requirements", e.target.value)} placeholder={"Eine Anforderung pro Zeile\nz. B. Projektplanung und Terminsteuerung"} />
                <span className="mt-1 block text-xs text-slate-500">Bis zu acht Anforderungen werden berücksichtigt.</span>
              </label>
            </fieldset>
            <fieldset className="space-y-4 border-t border-slate-200 pt-5">
              <legend className="text-base font-semibold">Kandidatenprofil</legend>
              <label className="block text-sm font-medium">Relevante Erfahrungen und Erfolge
                <textarea className={field} rows={5} required maxLength={2400} value={input.experience} onChange={(e) => change("experience", e.target.value)} placeholder="Ein fiktives Erfahrungsbeispiel pro Zeile" />
              </label>
              <label className="block text-sm font-medium">Wechsel- und Bewerbungsmotivation (optional)
                <textarea className={field} rows={3} maxLength={1000} value={input.motivation} onChange={(e) => change("motivation", e.target.value)} placeholder="Warum interessiert diese Position?" />
              </label>
              <label className="block text-sm font-medium">Entwicklungsfeld (optional)
                <textarea className={field} rows={2} maxLength={1000} value={input.development} onChange={(e) => change("development", e.target.value)} placeholder="Welche Kompetenz soll weiterentwickelt werden?" />
              </label>
              <label className="block text-sm font-medium">Gesprächsschwerpunkt
                <select className={field} value={input.focus} onChange={(e) => change("focus", e.target.value as InterviewInput["focus"])}>
                  <option value="hr">HR & Motivation</option><option value="technical">Fachgespräch</option><option value="leadership">Führung & Verantwortung</option>
                </select>
              </label>
            </fieldset>
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <button type="submit" className="w-full rounded-xl bg-[#0A1F44] px-5 py-3 text-sm font-semibold text-white hover:bg-[#12305F]">Interviewleitfaden erstellen</button>
          </form>

          {!guide ? (
            <section className={panel + " print:hidden"}>
              <h2 className="text-xl font-semibold">Dein Gesprächsleitfaden</h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">Der Leitfaden erscheint hier, sobald du Unternehmen, Zielposition, Anforderungen und Erfahrungen eingegeben oder den fiktiven Beispielsfall geladen hast.</p>
              <div className="mt-5 border-t border-slate-200 pt-4">
                <h3 className="font-semibold">Enthaltene Bereiche</h3>
                <List items={["Persönliche Vorstellung (60–90 Sekunden)", "Stellenanforderungen und mögliche Erfahrungsbezüge", "Fach-, Motivations- und Verhaltensfragen", "Antwortstruktur mit Situation, Aufgabe, Handlung und Ergebnis", "Eigene Fragen an das Unternehmen", "Vorbereitungscheckliste"]} />
              </div>
            </section>
          ) : (
            <article id="interview-result" lang={guide.language} className={panel + " scroll-mt-6 print:border-0 print:p-0 print:shadow-none"}>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-5">
                <div>
                  <p className="text-sm font-semibold text-[#896923]">EliteCV · {guide.market}</p>
                  <h2 className="mt-2 text-2xl font-bold">{t("Individuelle Interviewvorbereitung", "Individual interview preparation")}</h2>
                  <p className="mt-3 font-semibold">{guide.position} · {guide.company}</p>
                  {guide.companyContext && <p className="mt-2 text-sm text-slate-600">{t("Vorgegebener Firmenkontext:", "Provided employer context:")} {guide.companyContext}</p>}
                </div>
                <button type="button" onClick={() => window.print()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 print:hidden">{t("Drucken / PDF", "Print / PDF")}</button>
              </div>
              <p className="mt-4 rounded-lg bg-[#FFFCF5] p-3 text-xs leading-relaxed text-slate-600">{t("Regelbasierter Entwurf aus den eingegebenen Angaben. Keine Firmenrecherche, keine KI-Beurteilung und keine bestätigten Qualifikationen. Alle Beispiele und Aussagen prüfen.", "Rule-based draft from supplied information. No employer research, AI assessment or verified qualifications. Review all examples and statements.")}</p>
              <section className="mt-7 break-inside-avoid">
                <h3 className="text-lg font-semibold">{t("Persönliche Vorstellung", "Personal introduction")}</h3>
                <List items={guide.pitch} />
              </section>
              <section className="mt-7">
                <h3 className="text-lg font-semibold">{t("Anforderungen & mögliche Erfahrungsbezüge", "Requirements & possible experience links")}</h3>
                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                  {guide.requirements.map((item, i) => (
                    <div key={i} className="break-inside-avoid border-b border-slate-200 p-4 last:border-0">
                      <p className="text-sm font-semibold">{item.requirement}</p>
                      <p className="mt-2 text-sm text-slate-600">{item.possibleEvidence.length ? item.possibleEvidence.join(" · ") : t("Noch kein Stichwortbezug. Tatsächliches Beispiel ergänzen.", "No keyword link yet. Add a real example.")}</p>
                    </div>
                  ))}
                </div>
              </section>
              <section className="mt-7">
                <h3 className="text-lg font-semibold">{t("Interviewfragen & Antwortanker", "Interview questions & answer prompts")}</h3>
                <div className="mt-4 space-y-3">
                  {guide.questions.map((item, i) => (
                    <div key={i} className="break-inside-avoid rounded-xl border border-slate-200 p-4">
                      <p className="text-xs font-semibold text-[#896923]">{item.category}</p>
                      <h4 className="mt-2 text-sm font-semibold leading-relaxed">{item.question}</h4>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.answerGuide}</p>
                    </div>
                  ))}
                </div>
              </section>
              <section className="mt-7 break-inside-avoid">
                <h3 className="text-lg font-semibold">{t("Antwortstruktur (STAR)", "Answer structure (STAR)")}</h3>
                <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                  {guide.star.map((item) => <div key={item.title} className="rounded-lg bg-slate-50 p-3"><dt className="text-sm font-semibold">{item.title}</dt><dd className="mt-1 text-sm text-slate-600">{item.prompt}</dd></div>)}
                </dl>
              </section>
              <section className="mt-7 break-inside-avoid">
                <h3 className="text-lg font-semibold">{t("Eigene Fragen an das Unternehmen", "Questions for the employer")}</h3>
                <List items={guide.employerQuestions} />
              </section>
              <section className="mt-7 break-inside-avoid border-t border-slate-200 pt-5">
                <div className="flex justify-between gap-3"><h3 className="text-lg font-semibold">{t("Vorbereitungscheckliste", "Preparation checklist")}</h3><span className="text-sm font-medium text-slate-500">{checked.length}/{guide.preparation.length}</span></div>
                <div className="mt-3 space-y-3">
                  {guide.preparation.map((item, i) => (
                    <label key={i} className="flex items-start gap-3 text-sm leading-relaxed">
                      <input type="checkbox" checked={checked.includes(i)} onChange={(e) => setChecked((previous) => e.target.checked ? [...previous, i] : previous.filter((value) => value !== i))} className="mt-1 accent-[#0A1F44]" />
                      <span className={checked.includes(i) ? "text-slate-500 line-through" : "text-slate-700"}>{item}</span>
                    </label>
                  ))}
                </div>
              </section>
            </article>
          )}
        </div>
      </div>
    </main>
  );
}
