"use client";

import { useState, type FormEvent } from "react";
import { TALENT_SKILLS, TEST_TALENT_PROFILES, skillEvidence, type TalentProfile } from "../lib/talent-preview";
import { detachProfile, type MandateWorkspace, type TestMandate } from "../lib/talent-mandates";
import {
  DOSSIER_STAGES, PROCESS_STAGES, NOTE_LIMITS, allowedDossierStages, canMarkDemoPermission, hasDossierActivity,
  isTerminal, moveDossierStage, saveDossierNotes, setDemoPermission,
  type CandidateDossier, type DossierNotes, type DossierStage, type DossierEvent,
} from "../lib/talent-dossiers";
import type { Market } from "../lib/markets";

const marketNames: Record<Market, string> = { CH: "Schweiz", DE: "Deutschland", AT: "Österreich" };
const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const field = "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-[#99772B] disabled:bg-slate-50";
const secondary = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const primary = "rounded-lg bg-[#0A1F44] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#19345D] disabled:cursor-not-allowed disabled:opacity-50";
const statusColor: Record<DossierStage, string> = {
  review: "bg-slate-100 text-slate-700",
  meetingPlanned: "bg-blue-50 text-blue-900",
  meetingCompleted: "bg-blue-100 text-blue-900",
  presented: "bg-violet-50 text-violet-900",
  companyInterview: "bg-amber-50 text-amber-900",
  placed: "bg-emerald-50 text-emerald-900",
  ended: "bg-slate-100 text-slate-700",
};
const labels: Record<keyof DossierNotes, string> = {
  summary: "Fiktive Gesprächsnotizen / tätigkeitsbezogene Beobachtungen",
  openQuestions: "Offene fachliche Fragen",
  nextAction: "Nächster vereinbarter Schritt (Test)",
};
const placeholders: Record<keyof DossierNotes, string> = {
  summary: "z. B. Verantwortungsumfang im Projekt genauer erläutert.",
  openQuestions: "z. B. Erfahrung mit Kostenplanung konkretisieren.",
  nextAction: "z. B. Fachbezogene Rückfragen für das Testgespräch vorbereiten.",
};

function eventLabel(event: DossierEvent): string {
  if (event.type === "stage") return DOSSIER_STAGES[event.from] + " → " + DOSSIER_STAGES[event.to];
  if (event.type === "permission") return event.granted ? "Testfreigabe markiert" : "Testfreigabe zurückgenommen";
  return "Testnotizen aktualisiert";
}
function dateLabel(at: string) {
  return new Intl.DateTimeFormat("de-CH", { dateStyle: "medium", timeStyle: "short" }).format(new Date(at));
}
type Props = { workspace: MandateWorkspace; mandate: TestMandate; onChange: (next: MandateWorkspace) => void };

function DossierDetail({ workspace, mandate, dossier, profile, onChange }: Props & { dossier: CandidateDossier; profile: TalentProfile }) {
  const [draft, setDraft] = useState<DossierNotes>(() => ({ ...dossier.notes }));
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);
  const isOpen = mandate.status === "open";
  const editable = isOpen && !isTerminal(dossier.stage);
  const dirty = (Object.keys(draft) as (keyof DossierNotes)[]).some((key) => draft[key] !== dossier.notes[key]);
  const stages = allowedDossierStages(dossier);

  function run(action: () => void) {
    try { action(); }
    catch (error) { setFeedback({ text: error instanceof Error ? error.message : "Aktion nicht möglich.", error: true }); }
  }
  function saveNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(() => {
      const next = saveDossierNotes(workspace, mandate.id, profile.id, draft);
      const saved = next.mandates.find((m) => m.id === mandate.id)?.dossiers.find((d) => d.profileId === profile.id);
      if (!saved) throw new Error("Testdossier nicht gefunden.");
      onChange(next); setDraft({ ...saved.notes });
      setFeedback({ text: "Testnotizen in dieser Sitzung gespeichert.", error: false });
    });
  }
  function changeStage(next: DossierStage) {
    run(() => {
      onChange(moveDossierStage(workspace, mandate.id, profile.id, next));
      setFeedback({ text: "Teststatus aktualisiert: " + DOSSIER_STAGES[next], error: false });
    });
  }
  function stageLabel(next: DossierStage) {
    if (isTerminal(dossier.stage)) return "Prozess wieder öffnen";
    if (next === "ended") return "Prozess beenden";
    if (PROCESS_STAGES.indexOf(next) < PROCESS_STAGES.indexOf(dossier.stage)) return "Zurück: " + DOSSIER_STAGES[next];
    return "Weiter: " + DOSSIER_STAGES[next];
  }

  return (
    <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">{profile.id} · Fiktives Dossier</p>
          <h3 className="mt-1 text-xl font-semibold">{profile.title}</h3>
          <p className="mt-1 text-sm text-slate-600">{profile.context}</p>
          <p className="mt-2 text-xs text-slate-500">Arbeitswunsch: {profile.markets.map((market) => marketNames[market]).join(" · ")} | {profile.workModel}</p>
        </div>
        <span className={`rounded-md px-3 py-2 text-sm font-semibold ${statusColor[dossier.stage]}`}>{DOSSIER_STAGES[dossier.stage]}</span>
      </header>

      <div className="mt-5 border-t border-slate-200 pt-4">
        <h4 className="font-semibold">Kompetenzen zur Zielposition</h4>
        <dl className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
          {mandate.skills.map((skill) => {
            const evidence = skillEvidence(profile, skill);
            return (
              <div key={skill} className="grid gap-1 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                <dt className="text-sm font-semibold">{TALENT_SKILLS[skill]}</dt>
                <dd className="text-sm text-slate-600">
                  {evidence ? <><span className="block text-xs font-semibold text-emerald-800">Im Testprofil genannt</span>{evidence}</> : <span className="text-xs">Offen – im Gespräch klären</span>}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>

      <section className="mt-5 rounded-xl border border-[#C9A95A]/50 bg-[#FCFAF3] p-4">
        <h4 className="font-semibold">Vermittlungsprozess (Simulation)</h4>
        {!isOpen && <p className="mt-2 text-xs text-slate-600">Mandat ist nicht offen. Das Dossier ist nur lesbar.</p>}
        <p className="mt-2 text-sm text-slate-700">Testfreigabe für Profilvorstellung: <strong>{dossier.demoPermission ? "Markiert" : "Nicht markiert"}</strong></p>
        <p className="mt-1 text-xs text-slate-600">Reine Prozesssimulation. Es wird keine echte Einwilligung eingeholt, kein Profil versendet und niemand kontaktiert.</p>
        {canMarkDemoPermission(dossier) && (
          <button type="button" disabled={!isOpen} className={secondary + " mt-3"} onClick={() => run(() => {
            onChange(setDemoPermission(workspace, mandate.id, profile.id, !dossier.demoPermission));
            setFeedback({ text: dossier.demoPermission ? "Testfreigabe zurückgenommen." : "Testfreigabe markiert.", error: false });
          })}>{dossier.demoPermission ? "Testfreigabe zurücknehmen" : "Testfreigabe bestätigen"}</button>
        )}
        {["meetingCompleted", "presented", "companyInterview"].includes(dossier.stage) && !dossier.demoPermission &&
          <p className="mt-3 text-xs font-medium text-amber-900">Für den nächsten Vorstellungsschritt ist die simulierte Freigabe erforderlich.</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {stages.map((stage) => (
            <button key={stage} type="button" disabled={!isOpen || dirty}
              className={stage !== "ended" && (isTerminal(dossier.stage) || PROCESS_STAGES.indexOf(stage) > PROCESS_STAGES.indexOf(dossier.stage)) ? primary : secondary}
              onClick={() => changeStage(stage)}>{stageLabel(stage)}</button>
          ))}
        </div>
        {dirty && <p className="mt-2 text-xs text-slate-600">Vor einem Statuswechsel die geänderten Notizen speichern oder verwerfen.</p>}
      </section>

      <form className="mt-5 space-y-4" onSubmit={saveNotes}>
        <h4 className="font-semibold">Gesprächsnotizen &amp; nächste Schritte</h4>
        <p className="text-xs text-slate-500">Nur fiktive, berufsbezogene Angaben. Keine persönlichen oder sensiblen Daten. Nicht gespeicherte Eingaben gehen beim Wechsel des Dossiers verloren.</p>
        {(Object.keys(labels) as (keyof DossierNotes)[]).map((key) => (
          <label key={key} className="block text-sm font-semibold">
            {labels[key]}
            <textarea className={field} rows={key === "summary" ? 4 : 3} disabled={!editable} maxLength={NOTE_LIMITS[key]} value={draft[key]} placeholder={placeholders[key]}
              onChange={(e) => setDraft((previous) => ({ ...previous, [key]: e.target.value }))} />
          </label>
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={!editable || !dirty} className={primary}>Testnotizen speichern</button>
          <button type="button" disabled={!dirty} className={secondary} onClick={() => setDraft({ ...dossier.notes })}>Änderungen verwerfen</button>
        </div>
        {feedback && <p role={feedback.error ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${feedback.error ? "border-red-200 bg-red-50 text-red-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>{feedback.text}</p>}
      </form>

      <section className="mt-5 border-t border-slate-200 pt-4">
        <h4 className="font-semibold">Verlauf</h4>
        {dossier.history.length > 0 ? (
          <ol className="mt-3 space-y-2">
            {[...dossier.history].reverse().map((event, index) => (
              <li key={dossier.history.length - index} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-sm">
                <span>{eventLabel(event)}</span><time dateTime={event.at} className="text-xs text-slate-500">{dateLabel(event.at)}</time>
              </li>
            ))}
          </ol>
        ) : <p className="mt-2 text-sm text-slate-500">Noch keine Bearbeitungsvorgänge.</p>}
      </section>
    </article>
  );
}

export default function TalentDossiersPanel({ workspace, mandate, onChange }: Props) {
  const [selectedId, setSelectedId] = useState(mandate.profileIds[0] ?? "");
  const [filter, setFilter] = useState<DossierStage | "all">("all");
  const [feedback, setFeedback] = useState("");
  const visible = mandate.dossiers.filter((dossier) => filter === "all" || filter === dossier.stage);
  const selected = visible.find((dossier) => dossier.profileId === selectedId) ?? visible[0];
  const profile = TEST_TALENT_PROFILES.find((item) => item.id === selected?.profileId);

  return (
    <section id="dossier-workspace" className={panel + " scroll-mt-6"}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Kandidatendossiers &amp; Vermittlung</h2>
          <p className="mt-1 text-sm text-slate-600">{mandate.role} · {mandate.id}</p>
        </div>
        <label className="text-xs font-semibold">Vermittlungsstatus
          <select className={field} value={filter} onChange={(e) => setFilter(e.target.value as DossierStage | "all")}>
            <option value="all">Alle Testdossiers</option>
            {PROCESS_STAGES.map((stage) => <option key={stage} value={stage}>{DOSSIER_STAGES[stage]}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
        {PROCESS_STAGES.map((stage) => {
          const count = mandate.dossiers.filter((dossier) => dossier.stage === stage).length;
          return (
            <button key={stage} type="button" aria-pressed={filter === stage} onClick={() => setFilter((previous) => previous === stage ? "all" : stage)}
              className={`rounded-lg border p-3 text-left ${filter === stage ? "border-[#99772B] bg-[#FCFAF3]" : "border-slate-200 bg-slate-50"}`}>
              <span className="block text-xs font-medium text-slate-600">{DOSSIER_STAGES[stage]}</span>
              <span className="mt-1 block text-2xl font-bold tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>
      {feedback && <p role="status" className="mt-3 text-sm text-slate-600">{feedback}</p>}
      {mandate.dossiers.length === 0 ? <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">Noch keine Testprofile. Starte die Suche für dieses Mandat und ordne eine Merkliste zu.</p> : visible.length === 0 ? <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">Keine Testdossiers in diesem Vermittlungsstatus.</p> : (
        <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(240px,1fr)_minmax(0,2fr)]">
          <div className="space-y-2">
            {visible.map((dossier) => {
              const candidate = TEST_TALENT_PROFILES.find((item) => item.id === dossier.profileId);
              return (
                <div key={dossier.profileId} className={`rounded-xl border p-3 ${selected?.profileId === dossier.profileId ? "border-[#C9A95A] bg-[#FCFAF3]" : "border-slate-200"}`}>
                  <button type="button" aria-pressed={selected?.profileId === dossier.profileId} className="w-full text-left" onClick={() => { setSelectedId(dossier.profileId); setFeedback(""); }}>
                    <span className="block text-xs text-slate-500">{dossier.profileId}</span>
                    <span className="mt-1 block font-semibold">{candidate?.title ?? dossier.profileId}</span>
                    <span className={`mt-2 inline-block rounded px-2 py-1 text-xs font-semibold ${statusColor[dossier.stage]}`}>{DOSSIER_STAGES[dossier.stage]}</span>
                  </button>
                  {!hasDossierActivity(dossier) && mandate.status !== "closed" && (
                    <button type="button" className="mt-3 text-xs font-medium text-slate-600 underline" onClick={() => {
                      try { onChange(detachProfile(workspace, mandate.id, dossier.profileId)); setSelectedId(""); setFeedback("Unbearbeitete Zuordnung entfernt."); }
                      catch (error) { setFeedback(error instanceof Error ? error.message : "Entfernen nicht möglich."); }
                    }}>Unbearbeitete Zuordnung entfernen</button>
                  )}
                </div>
              );
            })}
          </div>
          {selected && profile ? <DossierDetail key={selected.profileId} workspace={workspace} mandate={mandate} dossier={selected} profile={profile}
            onChange={(next) => {
              const updated = next.mandates.find((m) => m.id === mandate.id)?.dossiers.find((d) => d.profileId === selected.profileId);
              if (updated && updated.stage !== selected.stage) { setSelectedId(selected.profileId); setFilter("all"); }
              onChange(next);
            }} /> :
            <p className="rounded-xl border border-dashed border-slate-300 p-5 text-sm text-slate-600">Wähle ein Testdossier zur Detailansicht.</p>}
        </div>
      )}
    </section>
  );
}
