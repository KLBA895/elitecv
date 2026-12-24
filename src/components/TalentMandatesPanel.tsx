"use client";

import { useState, type FormEvent } from "react";
import type { Market } from "../lib/markets";
import TalentDossiersPanel from "./TalentDossiersPanel";
import { hasDossierActivity } from "../lib/talent-dossiers";
import { TALENT_SKILLS, TALENT_SKILL_KEYS } from "../lib/talent-preview";
import {
  MANDATE_STATUS, addCompany, addMandate, editMandate, setMandateStatus,
  type MandateWorkspace, type MandateInput, type TestMandate, type MandateStatus,
} from "../lib/talent-mandates";

const marketNames: Record<Market, string> = { CH: "Schweiz", DE: "Deutschland", AT: "Österreich" };
const field = "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:outline-2 focus:outline-[#99772B]";
const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const secondary = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50";
const primary = "rounded-lg bg-[#0A1F44] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#19345D] disabled:opacity-50";
const blank = (companyId: string, market: Market): MandateInput => ({ companyId, market, role: "", context: "", skills: [] });

type Props = {
  workspace: MandateWorkspace;
  initialSelectedId?: string;
  onChange: (next: MandateWorkspace) => void;
  onSearch: (mandate: TestMandate) => void;
};

export default function TalentMandatesPanel({ workspace, initialSelectedId, onChange, onSearch }: Props) {
  const [filterCompany, setFilterCompany] = useState("all");
  const [filterStatus, setFilterStatus] = useState<MandateStatus | "all">("all");
  const [selectedId, setSelectedId] = useState(initialSelectedId ?? workspace.mandates[0]?.id ?? "");
  const [companyOpen, setCompanyOpen] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [companyIndustry, setCompanyIndustry] = useState("");
  const [companyMarket, setCompanyMarket] = useState<Market>("CH");
  const [draft, setDraft] = useState<MandateInput | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean } | null>(null);
  const visible = workspace.mandates.filter((mandate) =>
    (filterCompany === "all" || mandate.companyId === filterCompany) &&
    (filterStatus === "all" || mandate.status === filterStatus)
  );
  const selected = visible.find((mandate) => mandate.id === selectedId);
  function companyFor(mandate: TestMandate) {
    return workspace.companies.find((company) => company.id === mandate.companyId);
  }
  function run(action: () => void) {
    try { action(); }
    catch (error) { setFeedback({ message: error instanceof Error ? error.message : "Aktion nicht möglich.", error: true }); }
  }
  function saveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(() => {
      const next = addCompany(workspace, { name: companyName, industry: companyIndustry, market: companyMarket });
      onChange(next);
      setCompanyName(""); setCompanyIndustry(""); setCompanyOpen(false);
      setFeedback({ message: "Testfirma angelegt.", error: false });
    });
  }
  function startNew() {
    const company = workspace.companies.find((row) => row.id === filterCompany) ?? workspace.companies[0];
    if (company) setDraft(blank(company.id, company.market));
    setEditingId(null); setFeedback(null);
  }
  function startEdit(mandate: TestMandate) {
    setDraft({ companyId: mandate.companyId, role: mandate.role, market: mandate.market, context: mandate.context, skills: [...mandate.skills] });
    setEditingId(mandate.id); setFeedback(null);
  }
  function saveMandate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    run(() => {
      const next = editingId ? editMandate(workspace, editingId, draft) : addMandate(workspace, draft);
      const id = editingId ?? next.mandates[next.mandates.length - 1].id;
      onChange(next); setSelectedId(id); setFilterCompany("all"); setFilterStatus("all");
      setDraft(null); setEditingId(null);
      setFeedback({ message: "Testmandat gespeichert (nur in dieser Sitzung).", error: false });
    });
  }
  function changeStatus(mandate: TestMandate, status: MandateStatus) {
    run(() => {
      onChange(setMandateStatus(workspace, mandate.id, status));
      setFilterStatus("all");
      setFeedback({ message: "Mandatsstatus: " + MANDATE_STATUS[status], error: false });
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Testfirmen", value: workspace.companies.length },
          { label: "Offene Suchmandate", value: workspace.mandates.filter((m) => m.status === "open").length },
          { label: "Zuordnungen zu Mandaten", value: workspace.mandates.reduce((sum, m) => sum + m.profileIds.length, 0) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-600">{item.label}</p>
            <p className="mt-2 text-3xl font-bold tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>
      {feedback && <p role={feedback.error ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${feedback.error ? "border-red-200 bg-red-50 text-red-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>{feedback.message}</p>}

      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Firmen</h2>
          <button type="button" className={secondary} aria-expanded={companyOpen} onClick={() => setCompanyOpen(!companyOpen)}>{companyOpen ? "Formular schliessen" : "+ Testfirma anlegen"}</button>
        </div>
        {companyOpen && (
          <form className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3" onSubmit={saveCompany}>
            <label className="text-sm font-semibold">Fiktiver Firmenname<input className={field} required maxLength={90} value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Muster Firma D" /></label>
            <label className="text-sm font-semibold">Branche<input className={field} required maxLength={80} value={companyIndustry} onChange={(e) => setCompanyIndustry(e.target.value)} placeholder="z. B. Industrie" /></label>
            <label className="text-sm font-semibold">Firmensitz / Markt<select className={field} value={companyMarket} onChange={(e) => setCompanyMarket(e.target.value as Market)}>{(["CH","DE","AT"] as const).map((m) => <option key={m} value={m}>{marketNames[m]}</option>)}</select></label>
            <div className="sm:col-span-3"><button type="submit" className={primary}>Testfirma speichern</button></div>
          </form>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {workspace.companies.map((company) => (
            <button key={company.id} type="button" aria-pressed={filterCompany === company.id}
              onClick={() => { setFilterCompany((old) => old === company.id ? "all" : company.id); setSelectedId(""); }}
              className={`rounded-xl border p-4 text-left hover:border-[#99772B] ${filterCompany === company.id ? "border-[#C9A95A] bg-[#FCFAF3]" : "border-slate-200"}`}>
              <p className="text-xs text-slate-500">{company.id} · {marketNames[company.market]}</p>
              <p className="mt-1 font-semibold">{company.name}</p>
              <p className="mt-1 text-sm text-slate-600">{company.industry}</p>
              <p className="mt-3 text-xs font-medium text-[#99772B]">{workspace.mandates.filter((m) => m.companyId === company.id).length} Suchmandate anzeigen</p>
            </button>
          ))}
        </div>
      </section>

      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Suchmandate</h2>
          <button type="button" className={primary} onClick={startNew}>+ Suchmandat anlegen</button>
        </div>
        {draft && (
          <form onSubmit={saveMandate} className="mt-5 space-y-4 rounded-xl border border-[#C9A95A]/60 bg-[#FCFAF3] p-4">
            <h3 className="font-semibold">{editingId ? "Suchmandat bearbeiten" : "Neues Suchmandat"}</h3>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="text-sm font-semibold">Testfirma<select className={field} value={draft.companyId} onChange={(e) => {
                const company = workspace.companies.find((row) => row.id === e.target.value);
                if (company) setDraft({ ...draft, companyId: company.id, market: company.market });
              }}>{workspace.companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label className="text-sm font-semibold md:col-span-2">Zielposition<input className={field} required maxLength={100} value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} placeholder="z. B. Projektleitung" /></label>
              <label className="text-sm font-semibold">Arbeitsmarkt<select className={field} value={draft.market} onChange={(e) => setDraft({ ...draft, market: e.target.value as Market })}>{(["CH","DE","AT"] as const).map((m) => <option key={m} value={m}>{marketNames[m]}</option>)}</select></label>
              <label className="text-sm font-semibold md:col-span-2">Fiktive Aufgabenbeschreibung<textarea className={field} rows={3} required maxLength={700} value={draft.context} onChange={(e) => setDraft({ ...draft, context: e.target.value })} placeholder="Aufgaben, Verantwortung, Projektkontext" /></label>
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Relevante Kompetenzen</legend>
              <div className="flex flex-wrap gap-2">
                {TALENT_SKILL_KEYS.map((skill) => {
                  const active = draft.skills.includes(skill);
                  return <button key={skill} type="button" aria-pressed={active} onClick={() => setDraft({ ...draft, skills: active ? draft.skills.filter((s) => s !== skill) : [...draft.skills, skill] })}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium ${active ? "border-[#99772B] bg-[#F5F1E6]" : "border-slate-200 bg-white"}`}>{active ? "✓ " : ""}{TALENT_SKILLS[skill]}</button>;
                })}
              </div>
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <button className={primary} type="submit">Testmandat speichern</button>
              <button className={secondary} type="button" onClick={() => { setDraft(null); setEditingId(null); }}>Abbrechen</button>
            </div>
          </form>
        )}
        <div className="my-4 flex flex-wrap gap-3">
          <label className="min-w-40 flex-1 text-xs font-semibold">Firma<select className={field} value={filterCompany} onChange={(e) => { setFilterCompany(e.target.value); setSelectedId(""); }}><option value="all">Alle Firmen</option>{workspace.companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="min-w-40 flex-1 text-xs font-semibold">Mandatsstatus<select className={field} value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value as MandateStatus | "all"); setSelectedId(""); }}><option value="all">Alle Status</option>{(Object.keys(MANDATE_STATUS) as MandateStatus[]).map((s) => <option key={s} value={s}>{MANDATE_STATUS[s]}</option>)}</select></label>
        </div>
        {visible.length === 0 ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">Keine Testmandate für diese Auswahl.</p> : (
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(260px,1fr)_minmax(0,1.5fr)]">
            <div className="space-y-2">
              {visible.map((mandate) => (
                <button key={mandate.id} type="button" aria-pressed={selectedId === mandate.id} onClick={() => setSelectedId(mandate.id)}
                  className={`w-full rounded-xl border p-4 text-left hover:border-[#99772B] ${selectedId === mandate.id ? "border-[#C9A95A] bg-[#FCFAF3]" : "border-slate-200"}`}>
                  <p className="text-xs text-slate-500">{mandate.id} · {marketNames[mandate.market]}</p>
                  <p className="mt-1 font-semibold">{mandate.role}</p>
                  <p className="mt-1 text-sm text-slate-600">{companyFor(mandate)?.name}</p>
                  <p className="mt-2 text-xs font-medium">{MANDATE_STATUS[mandate.status]} · {mandate.profileIds.length} zugeordnete Profile</p>
                </button>
              ))}
            </div>
            {selected ? (
              <article className="min-w-0 rounded-xl border border-slate-200 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="text-xs text-slate-500">{selected.id} · {companyFor(selected)?.name}</p><h3 className="mt-1 text-xl font-bold">{selected.role}</h3><p className="mt-1 text-sm text-slate-600">{marketNames[selected.market]} · {MANDATE_STATUS[selected.status]}</p></div>
                  <button type="button" className={secondary} disabled={selected.status === "closed" || selected.dossiers.some(hasDossierActivity)} onClick={() => startEdit(selected)}>Bearbeiten</button>
                </div>
                {selected.dossiers.some(hasDossierActivity) && <p className="mt-2 text-xs text-slate-500">Bearbeitete Dossiers vorhanden: Für geänderte Anforderungen ein neues Suchmandat anlegen.</p>}
                <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{selected.context}</p>
                <h4 className="mt-4 text-sm font-semibold">Anforderungen</h4>
                <div className="mt-2 flex flex-wrap gap-2">{selected.skills.map((skill) => <span key={skill} className="rounded bg-slate-100 px-2 py-1 text-xs">{TALENT_SKILLS[skill]}</span>)}</div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button type="button" disabled={selected.status !== "open"} className={primary} onClick={() => onSearch(selected)}>Suche mit Mandat starten</button>
                  {selected.status !== "open" && <button type="button" className={secondary} onClick={() => changeStatus(selected, "open")}>Wieder öffnen</button>}
                  {selected.status === "open" && <button type="button" className={secondary} onClick={() => changeStatus(selected, "paused")}>Pausieren</button>}
                  {selected.status !== "closed" && <button type="button" className={secondary} onClick={() => changeStatus(selected, "closed")}>Abschliessen</button>}
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                  <p className="text-sm font-semibold">{selected.dossiers.length} manuell zugeordnete Testdossiers</p>
                  <a className={secondary} href="#dossier-workspace">Kandidatendossiers anzeigen</a>
                </div>
              </article>
            ) : <p className="rounded-xl border border-dashed border-slate-300 p-5 text-sm text-slate-600">Wähle ein Suchmandat zur Detailansicht.</p>}
          </div>
        )}
      </section>
      {selected && <TalentDossiersPanel key={selected.id} workspace={workspace} mandate={selected} onChange={onChange} />}
    </div>
  );
}
