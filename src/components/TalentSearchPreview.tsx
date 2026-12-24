"use client";

import Link from "next/link";
import { useState } from "react";
import {
  TALENT_SKILLS, TALENT_SKILL_KEYS, TEST_TALENT_PROFILES,
  emptyTalentSearch, sampleTalentSearch, filterTalentProfiles, skillEvidence,
  type TalentSearch, type TalentSkill, type TalentProfile,
} from "../lib/talent-preview";
import type { Market } from "../lib/markets";
import TalentMandatesPanel from "./TalentMandatesPanel";
import { createMandateWorkspace, attachProfiles, searchForMandate, type TestMandate } from "../lib/talent-mandates";

const MARKET_NAMES: Record<Market, string> = { CH: "Schweiz", DE: "Deutschland", AT: "Österreich" };
const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-[#99772B]";
const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const secondary = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const primary = "rounded-lg bg-[#0A1F44] px-3 py-2 text-sm font-semibold text-white hover:bg-[#19345D] disabled:cursor-not-allowed disabled:opacity-50";
const MAX_SHORTLIST = 4;

export default function TalentSearchPreview() {
  const [view, setView] = useState<"search" | "mandates">("mandates");
  const [workspace, setWorkspace] = useState(createMandateWorkspace);
  const [activeMandateId, setActiveMandateId] = useState<string | null>(null);
  const [lastMandateId, setLastMandateId] = useState<string>();
  const [mandateFeedback, setMandateFeedback] = useState<{ text: string; error: boolean } | null>(null);
  const [search, setSearch] = useState<TalentSearch>(emptyTalentSearch);
  const [shortlist, setShortlist] = useState<string[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const activeMandate = workspace.mandates.find((mandate) => mandate.id === activeMandateId);
  const activeCompany = workspace.companies.find((company) => company.id === activeMandate?.companyId);
  const results = filterTalentProfiles(TEST_TALENT_PROFILES, search);
  const selected = shortlist.flatMap((id) => TEST_TALENT_PROFILES.filter((profile) => profile.id === id));
  const comparisonSkills = search.skills.length
    ? search.skills
    : TALENT_SKILL_KEYS.filter((skill) => selected.some((profile) => skillEvidence(profile, skill)));

  function update<K extends keyof TalentSearch>(key: K, value: TalentSearch[K]) {
    setSearch((previous) => ({ ...previous, [key]: value }));
  }
  function toggleSkill(skill: TalentSkill) {
    setSearch((previous) => ({
      ...previous,
      skills: previous.skills.includes(skill)
        ? previous.skills.filter((item) => item !== skill)
        : [...previous.skills, skill],
    }));
  }
  function toggleProfile(profile: TalentProfile) {
    setShortlist((previous) =>
      previous.includes(profile.id) ? previous.filter((id) => id !== profile.id)
        : previous.length < MAX_SHORTLIST ? [...previous, profile.id] : previous
    );
  }
  function startMandateSearch(mandate: TestMandate) {
    if (mandate.status !== "open") return;
    setActiveMandateId(mandate.id);
    setLastMandateId(mandate.id);
    setMandateFeedback(null);
    setSearch(searchForMandate(mandate));
    setShortlist([]);
    setExpandedId(null);
    setView("search");
  }
  function assignShortlist() {
    if (!activeMandate) return;
    try {
      const next = attachProfiles(workspace, activeMandate.id, shortlist);
      setWorkspace(next);
      setMandateFeedback({ text: "Merkliste dem Testmandat zugeordnet. Bestehende Zuordnungen bleiben erhalten.", error: false });
    } catch (error) {
      setMandateFeedback({ text: error instanceof Error ? error.message : "Zuordnung nicht möglich.", error: true });
    }
  }
  function reset() {
    setActiveMandateId(null);
    setMandateFeedback(null);
    setSearch(emptyTalentSearch());
    setShortlist([]);
    setExpandedId(null);
  }

  return (
    <main lang="de" className="min-h-screen bg-[#F6F7F9] text-[#0A1F44]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-5 py-5 lg:px-10">
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/" className="text-2xl font-bold">Elite<span className="text-[#99772B]">CV</span></Link>
            <span className="border-l border-slate-200 pl-3 text-sm font-semibold">Talent Search</span>
          </div>
          <nav className="flex flex-wrap items-center gap-5 text-sm">
            <a href="/admin/preview" className="font-semibold hover:underline">Admin-Übersicht</a>
            <Link className="font-semibold hover:underline" href="/admin/interview-preview">Interview-Werkstatt</Link>
            <form action="/admin/preview-logout" method="post"><button type="submit" className="rounded-lg border border-slate-300 px-3 py-2 font-semibold hover:bg-slate-50">Abmelden</button></form>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] px-5 pb-12 pt-8 lg:px-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Talent Search</h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-600">Fach- und Führungsprofile anhand von Stellenanforderungen suchen, vergleichen und manuell vormerken.</p>
          </div>
          {view === "search" && <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} onClick={() => { reset(); setSearch(sampleTalentSearch()); }}>Beispielsuche laden</button>
            <button type="button" className={secondary} onClick={reset}>Suche zurücksetzen</button>
          </div>}
        </div>
        <aside className="mb-6 rounded-xl border border-[#C9A95A]/50 bg-[#FCFAF3] px-4 py-3 text-sm text-slate-700">
          Interne Funktionsvorschau mit fiktiven Firmen, Mandaten und Profilen. Keine externe Suche, keine automatische Rangliste oder Auswahl. Änderungen bleiben nur erhalten, solange diese Seite geöffnet ist. Keine Übertragung. Bitte keine echten Kundendaten eingeben.
        </aside>

        <div className="mb-6 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2" aria-label="Talent Search Bereiche">
          <button type="button" aria-pressed={view === "mandates"} className={view === "mandates" ? primary : secondary} onClick={() => { setView("mandates"); setActiveMandateId(null); setMandateFeedback(null); }}>Firmen &amp; Suchmandate</button>
          <button type="button" aria-pressed={view === "search"} className={view === "search" ? primary : secondary} onClick={() => setView("search")}>Profilsuche &amp; Vergleich</button>
        </div>
        {view === "mandates" ? (
          <TalentMandatesPanel workspace={workspace} initialSelectedId={lastMandateId} onChange={setWorkspace} onSearch={startMandateSearch} />
        ) : (
          <>
          {activeMandate && (
            <section className="mb-6 rounded-xl border border-[#C9A95A]/60 bg-[#FCFAF3] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#896923]">{activeMandate.id} · {activeCompany?.name}</p>
                  <h2 className="mt-1 text-lg font-semibold">Suche für {activeMandate.role}</h2>
                  <p className="mt-1 text-sm text-slate-600">{activeMandate.profileIds.length} bereits zugeordnete Profile. Suchfilter können angepasst werden; die Mandatsanforderungen bleiben unverändert.</p>
                </div>
                <button type="button" className={secondary} onClick={() => { setView("mandates"); setActiveMandateId(null); setMandateFeedback(null); }}>Zum Suchmandat</button>
              </div>
            </section>
          )}
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ["Fiktive Profile", TEST_TALENT_PROFILES.length],
            ["Suchergebnisse", results.length],
            ["Manuell vorgemerkt", shortlist.length],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm text-slate-600">{label}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(300px,360px)_minmax(0,1fr)]">
          <section className={panel} aria-labelledby="requirements">
            <h2 id="requirements" className="text-lg font-semibold">Stellenanforderungen</h2>
            <div className="mt-4 space-y-4">
              <label className="block text-sm font-semibold">
                Zielposition (interne Bezeichnung)
                <input className={field + " mt-1.5"} value={search.role} maxLength={100} onChange={(event) => update("role", event.target.value)} placeholder="z. B. Technische Projektleitung" />
                <span className="mt-1 block text-xs font-normal text-slate-500">Dient als Titel des Vergleichs.</span>
              </label>
              <label className="block text-sm font-semibold">
                Gewünschter Arbeitsmarkt
                <select className={field + " mt-1.5"} value={search.market} onChange={(event) => update("market", event.target.value as TalentSearch["market"])}>
                  <option value="all">Alle DACH-Märkte</option>
                  <option value="CH">Schweiz</option>
                  <option value="DE">Deutschland</option>
                  <option value="AT">Österreich</option>
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Stichwortsuche
                <input className={field + " mt-1.5"} value={search.keyword} maxLength={150} onChange={(event) => update("keyword", event.target.value)} placeholder="z. B. Konstruktion, ERP" />
                <span className="mt-1 block text-xs font-normal text-slate-500">Durchsucht Rollen, Tätigkeiten und im Testprofil genannte Kompetenzen.</span>
              </label>

              <fieldset>
                <legend className="mb-2 text-sm font-semibold">Relevante Kompetenzen</legend>
                <div className="flex flex-wrap gap-2">
                  {TALENT_SKILL_KEYS.map((skill) => {
                    const active = search.skills.includes(skill);
                    return (
                      <button key={skill} type="button" aria-pressed={active} onClick={() => toggleSkill(skill)}
                        className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${active ? "border-[#99772B] bg-[#F5F1E6] text-[#0A1F44] ring-1 ring-[#99772B]" : "border-slate-200 bg-white text-slate-700 hover:border-[#99772B]"}`}>
                        {active ? "✓ " : ""}{TALENT_SKILLS[skill]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <label className="block text-sm font-semibold">
                Suchmodus
                <select className={field + " mt-1.5"} value={search.mode} onChange={(event) => update("mode", event.target.value as TalentSearch["mode"])}>
                  <option value="allProfiles">Alle Profile mit Kompetenzvergleich</option>
                  <option value="anySkill">Mindestens eine Kompetenz angegeben</option>
                  <option value="allSkills">Alle gewählten Kompetenzen angegeben</option>
                </select>
                <span className="mt-1 block text-xs font-normal text-slate-500">Nicht angegebene Kompetenzen bleiben offen und gelten nicht als fehlende Fähigkeit.</span>
              </label>
            </div>
          </section>

          <section className={panel} aria-labelledby="results">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="results" className="text-lg font-semibold">Suchergebnisse</h2>
                <p className="mt-1 text-xs text-slate-500">Sortiert nach Profil-ID · Merkliste bis zu {MAX_SHORTLIST} Profile</p>
              </div>
              <p aria-live="polite" className="text-sm font-semibold">{results.length} von {TEST_TALENT_PROFILES.length} Profilen</p>
            </div>
            {results.length === 0 && (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
                <p>Keine Testprofile entsprechen den gewählten Suchfiltern.</p>
                <button type="button" className={secondary + " mt-3"} onClick={() => setSearch((previous) => ({ ...previous, mode: "allProfiles", keyword: "", market: "all" }))}>Filter lockern</button>
              </div>
            )}
            <div className="mt-5 grid gap-4 2xl:grid-cols-2">
              {results.map((profile) => {
                const isSelected = shortlist.includes(profile.id);
                const isExpanded = expandedId === profile.id;
                const evidenceKeys = TALENT_SKILL_KEYS.filter((skill) => skillEvidence(profile, skill));
                return (
                  <article key={profile.id} className={`min-w-0 rounded-xl border p-4 ${isSelected ? "border-[#C9A95A] bg-[#FCFAF3]" : "border-slate-200 bg-white"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500">{profile.id}</span>
                      {isSelected && <span className="text-xs font-semibold text-[#896923]">Vorgemerkt</span>}
                    </div>
                    <h3 className="mt-1 text-lg font-semibold">{profile.title}</h3>
                    <p className="mt-1 text-sm text-slate-600">{profile.context}</p>
                    <p className="mt-3 text-xs text-slate-600">Arbeitswunsch: {profile.markets.map((market) => MARKET_NAMES[market]).join(" · ")} | {profile.workModel}</p>
                    {search.skills.length > 0 ? (
                      <ul className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-sm">
                        {search.skills.map((skill) => {
                          const evidence = skillEvidence(profile, skill);
                          return (
                            <li key={skill} className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                              <span>{TALENT_SKILLS[skill]}</span>
                              <span className={`rounded px-2 py-0.5 text-xs font-medium ${evidence ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{evidence ? "Im Profil angegeben" : "Offen"}</span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {evidenceKeys.map((skill) => <span key={skill} className="rounded-md bg-slate-100 px-2 py-1 text-xs">{TALENT_SKILLS[skill]}</span>)}
                      </div>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" aria-expanded={isExpanded} className={secondary} onClick={() => setExpandedId(isExpanded ? null : profile.id)}>{isExpanded ? "Details schliessen" : "Profil ansehen"}</button>
                      <button type="button" aria-pressed={isSelected} disabled={!isSelected && shortlist.length >= MAX_SHORTLIST} className={isSelected ? secondary : primary} onClick={() => toggleProfile(profile)}>{isSelected ? "Entfernen" : "Vormerken"}</button>
                    </div>
                    {isExpanded && (
                      <dl className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-white p-3 text-sm">
                        {evidenceKeys.map((skill) => (
                          <div key={skill}>
                            <dt className="font-semibold">{TALENT_SKILLS[skill]}</dt>
                            <dd className="mt-1 text-slate-600">{skillEvidence(profile, skill)}</dd>
                          </div>
                        ))}
                        </dl>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </div>

        <section className={panel + " mt-6"} aria-labelledby="comparison">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="comparison" className="text-xl font-semibold">Merkliste &amp; Kompetenzvergleich</h2>
              {search.role.trim() && <p className="mt-1 break-words text-sm font-medium">Zielposition: {search.role.trim()}</p>}
              <p className="mt-2 text-xs text-slate-500">Vergleich der manuell vorgemerkten Testprofile; auch wenn sich die Suchfilter ändern.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {activeMandate && <button type="button" className={primary} disabled={!selected.length || activeMandate.status !== "open"} onClick={assignShortlist}>Merkliste dem Mandat zuordnen</button>}
              <button type="button" className={secondary} disabled={!selected.length} onClick={() => setShortlist([])}>Merkliste leeren</button>
            </div>
          </div>
          {mandateFeedback && <p role={mandateFeedback.error ? "alert" : "status"} className={`mt-4 rounded-lg border p-3 text-sm ${mandateFeedback.error ? "border-red-200 bg-red-50 text-red-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>{mandateFeedback.text}</p>}
          {selected.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-600">Merke interessante Profile vor, um die genannten Kompetenzen direkt nebeneinander zu lesen.</p>
          ) : (
            <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200" tabIndex={0} aria-label="Kompetenzvergleich, horizontal scrollbar">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <caption className="sr-only">Kompetenzvergleich der vorgemerkten fiktiven Profile</caption>
                <thead className="bg-slate-50">
                  <tr>
                    <th scope="col" className="min-w-40 p-4 align-top">Anforderung</th>
                    {selected.map((profile) => (
                      <th scope="col" key={profile.id} className="min-w-56 border-l border-slate-200 p-4 align-top">
                        <p className="text-xs font-normal text-slate-500">{profile.id}</p>
                        <p className="mt-1">{profile.title}</p>
                        <button type="button" className="mt-2 text-xs font-medium underline" onClick={() => toggleProfile(profile)}>Entfernen</button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparisonSkills.map((skill) => (
                    <tr key={skill} className="border-t border-slate-200">
                      <th scope="row" className="p-4 align-top font-semibold">{TALENT_SKILLS[skill]}</th>
                      {selected.map((profile) => {
                        const evidence = skillEvidence(profile, skill);
                        return (
                          <td key={profile.id} className="border-l border-slate-200 p-4 align-top">
                            <p className={`text-xs font-semibold ${evidence ? "text-emerald-800" : "text-slate-500"}`}>{evidence ? "Im Testprofil angegeben" : "Offen – nachfragen"}</p>
                            {evidence && <p className="mt-1.5 leading-relaxed text-slate-700">{evidence}</p>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
          </>
        )}
      </div>
    </main>
  );
}
