import type { MandateWorkspace, TestMandate } from "./talent-mandates";
import { TEST_TALENT_PROFILES } from "./talent-preview";

export const DOSSIER_STAGES = {
  review: "Vorgemerkt",
  meetingPlanned: "Erstgespräch geplant",
  meetingCompleted: "Erstgespräch geführt",
  presented: "Profil vorgestellt",
  companyInterview: "Firmeninterview",
  placed: "Vermittelt",
  ended: "Prozess beendet",
} as const;
export type DossierStage = keyof typeof DOSSIER_STAGES;
export const PROCESS_STAGES: readonly DossierStage[] = [
  "review", "meetingPlanned", "meetingCompleted", "presented", "companyInterview", "placed", "ended",
];
export type DossierNotes = {
  summary: string;
  openQuestions: string;
  nextAction: string;
};
export type DossierEvent =
  | { type: "stage"; from: DossierStage; to: DossierStage; at: string }
  | { type: "permission"; granted: boolean; at: string }
  | { type: "notes"; at: string };
export type CandidateDossier = {
  profileId: string;
  stage: DossierStage;
  demoPermission: boolean;
  notes: DossierNotes;
  history: DossierEvent[];
};

export const NOTE_LIMITS: Record<keyof DossierNotes, number> = {
  summary: 1200, openQuestions: 800, nextAction: 400,
};

export function createDossier(profileId: string): CandidateDossier {
  if (!TEST_TALENT_PROFILES.some((profile) => profile.id === profileId)) throw new Error("Unbekannte Testprofil-ID.");
  return { profileId, stage: "review", demoPermission: false, notes: { summary: "", openQuestions: "", nextAction: "" }, history: [] };
}
export function hasDossierActivity(dossier: CandidateDossier): boolean {
  return dossier.stage !== "review" || dossier.demoPermission || dossier.history.length > 0 ||
    Object.values(dossier.notes).some((value) => value.trim().length > 0);
}
export function isTerminal(stage: DossierStage) {
  return stage === "placed" || stage === "ended";
}
export function allowedDossierStages(dossier: CandidateDossier): DossierStage[] {
  if (isTerminal(dossier.stage)) return ["review"]; // Explicit reopen; retains history, resets simulated permission.
  const at = PROCESS_STAGES.indexOf(dossier.stage);
  if (at < 0) return [];
  const result: DossierStage[] = [];
  // Manual correction to previous stage; never skip a stage forward.
  if (at > 0) result.push(PROCESS_STAGES[at - 1]);
  const next = PROCESS_STAGES[at + 1];
  if (next && (!["presented", "companyInterview", "placed"].includes(next) || dossier.demoPermission)) result.push(next);
  result.push("ended");
  return result;
}
export function canMarkDemoPermission(dossier: CandidateDossier) {
  return ["meetingCompleted", "presented", "companyInterview"].includes(dossier.stage);
}

function updateDossier(
  state: MandateWorkspace,
  mandateId: string,
  profileId: string,
  update: (dossier: CandidateDossier, mandate: TestMandate) => CandidateDossier
): MandateWorkspace {
  const mandate = state.mandates.find((item) => item.id === mandateId);
  if (!mandate) throw new Error("Testmandat nicht gefunden.");
  if (mandate.status !== "open") throw new Error("Nur offene Mandate können bearbeitet werden.");
  const dossier = mandate.dossiers.find((item) => item.profileId === profileId);
  if (!dossier || !mandate.profileIds.includes(profileId)) throw new Error("Testdossier nicht gefunden.");
  const changed = update(dossier, mandate);
  if (changed === dossier) return state;
  return { ...state, mandates: state.mandates.map((item) => item.id === mandateId
    ? { ...item, dossiers: item.dossiers.map((row) => row.profileId === profileId ? changed : row) } : item) };
}

function appendEvent(dossier: CandidateDossier, event: DossierEvent): DossierEvent[] {
  if (dossier.history.length >= 200) throw new Error("Maximal 200 Vorgänge je Testdossier pro Sitzung.");
  return [...dossier.history, event];
}
function now() {
  return new Date().toISOString();
}

export function moveDossierStage(state: MandateWorkspace, mandateId: string, profileId: string, next: DossierStage): MandateWorkspace {
  return updateDossier(state, mandateId, profileId, (dossier) => {
    if (!allowedDossierStages(dossier).includes(next)) throw new Error("Dieser Statuswechsel ist nicht möglich. Bitte Reihenfolge und Testfreigabe prüfen.");
    return {
      ...dossier, stage: next,
      // Going back before completion, ending, or reopening requires a fresh simulated release.
      demoPermission: ["review", "meetingPlanned", "ended"].includes(next) ? false : dossier.demoPermission,
      history: appendEvent(dossier, { type: "stage", from: dossier.stage, to: next, at: now() }),
    };
  });
}

export function setDemoPermission(state: MandateWorkspace, mandateId: string, profileId: string, granted: boolean): MandateWorkspace {
  return updateDossier(state, mandateId, profileId, (dossier) => {
    if (typeof granted !== "boolean" || !canMarkDemoPermission(dossier)) throw new Error("Testfreigabe erst nach dem Erstgespräch bearbeiten.");
    if (dossier.demoPermission === granted) return dossier;
    return {
      ...dossier, demoPermission: granted,
      history: appendEvent(dossier, { type: "permission", granted, at: now() }),
    };
  });
}

export function saveDossierNotes(state: MandateWorkspace, mandateId: string, profileId: string, input: DossierNotes): MandateWorkspace {
  return updateDossier(state, mandateId, profileId, (dossier) => {
    if (isTerminal(dossier.stage)) throw new Error("Abgeschlossenen Prozess zuerst wieder öffnen.");
    const notes: DossierNotes = {
      summary: input.summary.trim(),
      openQuestions: input.openQuestions.trim(),
      nextAction: input.nextAction.trim(),
    };
    for (const key of Object.keys(NOTE_LIMITS) as (keyof DossierNotes)[]) {
      if (notes[key].length > NOTE_LIMITS[key]) throw new Error("Testnotiz überschreitet die zulässige Länge.");
    }
    if ((Object.keys(notes) as (keyof DossierNotes)[]).every((key) => notes[key] === dossier.notes[key])) return dossier;
    return { ...dossier, notes, history: appendEvent(dossier, { type: "notes", at: now() }) };
  });
}
