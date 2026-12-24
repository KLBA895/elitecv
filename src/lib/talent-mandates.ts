import type { Market } from "./markets";
import { createDossier, hasDossierActivity, type CandidateDossier } from "./talent-dossiers";
import { TALENT_SKILL_KEYS, TEST_TALENT_PROFILES, type TalentSearch, type TalentSkill } from "./talent-preview";

export type TestCompany = { id: string; name: string; market: Market; industry: string };
export type MandateStatus = "open" | "paused" | "closed";
export type TestMandate = {
  id: string;
  companyId: string;
  role: string;
  market: Market;
  context: string;
  skills: TalentSkill[];
  status: MandateStatus;
  profileIds: string[];
  dossiers: CandidateDossier[];
};
export type MandateWorkspace = { companies: TestCompany[]; mandates: TestMandate[] };
export const MANDATE_STATUS: Record<MandateStatus, string> = {
  open: "Offen", paused: "Pausiert", closed: "Abgeschlossen",
};

export function createMandateWorkspace(): MandateWorkspace {
  return {
    companies: [
      { id: "TEST-FIRMA-001", name: "Muster Industrie A", market: "CH", industry: "Maschinenbau" },
      { id: "TEST-FIRMA-002", name: "Muster Digital B", market: "DE", industry: "Technologie" },
      { id: "TEST-FIRMA-003", name: "Muster Produktion C", market: "AT", industry: "Fertigung" },
    ],
    mandates: [
      { id: "TEST-MANDAT-001", companyId: "TEST-FIRMA-001", role: "Technische Projektleitung", market: "CH",
        context: "Planung technischer Investitionsprojekte und Koordination eines Projektteams.",
        skills: ["projectManagement", "engineering", "leadership"], status: "open", profileIds: ["TEST-TAL-01"], dossiers: [createDossier("TEST-TAL-01")] },
      { id: "TEST-MANDAT-002", companyId: "TEST-FIRMA-002", role: "Business Controlling", market: "DE",
        context: "Budgetplanung und Ausbau des internen Reportings.",
        skills: ["finance", "data", "erp"], status: "open", profileIds: [], dossiers: [] },
      { id: "TEST-MANDAT-003", companyId: "TEST-FIRMA-003", role: "Produktionsleitung", market: "AT",
        context: "Organisation der Produktion und Optimierung der Abläufe.",
        skills: ["production", "leadership", "quality"], status: "paused", profileIds: [], dossiers: [] },
    ],
  };
}

function clean(value: string, label: string, limit: number): string {
  const result = value.trim();
  if (!result || result.length > limit) throw new Error(label + " eingeben (max. " + limit + " Zeichen).");
  return result;
}
function cleanMarket(value: Market): Market {
  if (!["CH", "DE", "AT"].includes(value)) throw new Error("Ungültiger Markt.");
  return value;
}
function nextId(prefix: string, rows: readonly { id: string }[]) {
  const max = Math.max(0, ...rows.map((row) => Number(row.id.slice(prefix.length))).filter(Number.isInteger));
  return prefix + String(max + 1).padStart(3, "0");
}
function validateSkills(skills: readonly TalentSkill[]): TalentSkill[] {
  const distinct = [...new Set(skills)];
  if (distinct.length === 0 || distinct.some((key) => !TALENT_SKILL_KEYS.includes(key))) {
    throw new Error("Mindestens eine gültige Kompetenz auswählen.");
  }
  return distinct;
}

export function addCompany(state: MandateWorkspace, values: Omit<TestCompany, "id">): MandateWorkspace {
  if (state.companies.length >= 30) throw new Error("Maximal 30 Testfirmen pro Sitzung.");
  const name = clean(values.name, "Fiktiven Firmennamen", 90);
  if (state.companies.some((company) => company.name.toLowerCase() === name.toLowerCase())) {
    throw new Error("Diese Testfirma ist bereits vorhanden.");
  }
  const company: TestCompany = {
    id: nextId("TEST-FIRMA-", state.companies), name,
    market: cleanMarket(values.market), industry: clean(values.industry, "Branche", 80),
  };
  return { ...state, companies: [...state.companies, company] };
}

export type MandateInput = Pick<TestMandate, "companyId" | "role" | "market" | "context" | "skills">;
function validateMandate(state: MandateWorkspace, input: MandateInput): MandateInput {
  if (!state.companies.some((company) => company.id === input.companyId)) throw new Error("Testfirma auswählen.");
  return {
    companyId: input.companyId, role: clean(input.role, "Zielposition", 100),
    market: cleanMarket(input.market), context: clean(input.context, "Fiktive Aufgabenbeschreibung", 700),
    skills: validateSkills(input.skills),
  };
}
export function addMandate(state: MandateWorkspace, input: MandateInput): MandateWorkspace {
  if (state.mandates.length >= 60) throw new Error("Maximal 60 Testmandate pro Sitzung.");
  const mandate: TestMandate = {
    ...validateMandate(state, input),
    id: nextId("TEST-MANDAT-", state.mandates), status: "open", profileIds: [], dossiers: [],
  };
  return { ...state, mandates: [...state.mandates, mandate] };
}
function updateMandate(state: MandateWorkspace, id: string, update: (mandate: TestMandate) => TestMandate): MandateWorkspace {
  const current = state.mandates.find((mandate) => mandate.id === id);
  if (!current) throw new Error("Testmandat nicht gefunden.");
  const changed = update(current);
  return { ...state, mandates: state.mandates.map((mandate) => mandate.id === id ? changed : mandate) };
}
export function editMandate(state: MandateWorkspace, id: string, input: MandateInput): MandateWorkspace {
  return updateMandate(state, id, (mandate) => {
    if (mandate.status === "closed") throw new Error("Abgeschlossenes Mandat zuerst wieder öffnen.");
    const validated = validateMandate(state, input);
    const changed = validated.companyId !== mandate.companyId || validated.role !== mandate.role ||
      validated.market !== mandate.market || validated.context !== mandate.context ||
      validated.skills.length !== mandate.skills.length || validated.skills.some((skill) => !mandate.skills.includes(skill));
    if (changed && mandate.dossiers.some(hasDossierActivity)) {
      throw new Error("Mandat mit bearbeiteten Dossiers nicht umdefinieren. Bitte ein neues Suchmandat erstellen.");
    }
    return { ...mandate, ...validated };
  });
}
export function setMandateStatus(state: MandateWorkspace, id: string, status: MandateStatus): MandateWorkspace {
  if (!Object.hasOwn(MANDATE_STATUS, status)) throw new Error("Unbekannter Mandatsstatus.");
  return updateMandate(state, id, (mandate) => ({ ...mandate, status }));
}
export function attachProfiles(state: MandateWorkspace, id: string, profileIds: readonly string[]): MandateWorkspace {
  if (!profileIds.length) throw new Error("Zuerst Testprofile vormerken.");
  if (profileIds.some((profileId) => !TEST_TALENT_PROFILES.some((profile) => profile.id === profileId))) {
    throw new Error("Unbekannte Testprofil-ID.");
  }
  return updateMandate(state, id, (mandate) => {
    if (mandate.status !== "open") throw new Error("Profile können nur offenen Mandaten zugeordnet werden.");
    const added = [...new Set(profileIds)].filter((profileId) => !mandate.profileIds.includes(profileId));
    return { ...mandate, profileIds: [...mandate.profileIds, ...added],
      dossiers: [...mandate.dossiers, ...added.map(createDossier)] };
  });
}
export function detachProfile(state: MandateWorkspace, id: string, profileId: string): MandateWorkspace {
  return updateMandate(state, id, (mandate) => {
    if (mandate.status === "closed") throw new Error("Abgeschlossenes Mandat zuerst wieder öffnen.");
    const dossier = mandate.dossiers.find((item) => item.profileId === profileId);
    if (dossier && hasDossierActivity(dossier)) throw new Error("Bearbeitete Dossiers bleiben im Mandat. Nutze den Status Prozess beendet.");
    return { ...mandate, profileIds: mandate.profileIds.filter((value) => value !== profileId),
      dossiers: mandate.dossiers.filter((item) => item.profileId !== profileId) };
  });
}
export function searchForMandate(mandate: TestMandate): TalentSearch {
  return { role: mandate.role, market: mandate.market, skills: [...mandate.skills], keyword: "", mode: "allProfiles" };
}
