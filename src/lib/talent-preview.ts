import type { Market } from "./markets";

export const TALENT_SKILLS = {
  projectManagement: "Projektmanagement",
  leadership: "Team- und Projektleitung",
  cad: "CAD / Konstruktion",
  engineering: "Maschinenbau / Engineering",
  production: "Produktion / Prozessoptimierung",
  quality: "Qualitätsmanagement",
  finance: "Finanzen / Controlling",
  data: "Datenanalyse / Reporting",
  erp: "ERP / SAP",
  hr: "Personalmanagement",
  recruiting: "Recruiting",
  software: "Softwareentwicklung",
  customer: "Kundenberatung / Vertrieb",
  change: "Change Management",
} as const;

export type TalentSkill = keyof typeof TALENT_SKILLS;
export const TALENT_SKILL_KEYS = Object.keys(TALENT_SKILLS) as TalentSkill[];

export type TalentProfile = {
  id: string;
  title: string;
  markets: readonly Market[];
  context: string;
  evidence: Partial<Record<TalentSkill, string>>;
  workModel: string;
};

// Completely fictional role profiles; no real identities or imported records.
export const TEST_TALENT_PROFILES: readonly TalentProfile[] = [
  {
    id: "TEST-TAL-01", title: "Technische Projektleitung",
    markets: ["CH", "DE"], workModel: "Hybrid / vor Ort",
    context: "Industrieanlagen und technische Investitionsprojekte",
    evidence: {
      projectManagement: "Planung von Meilensteinen, Kosten und Ressourcen in Anlagenprojekten.",
      leadership: "Koordination eines interdisziplinären Projektteams.",
      engineering: "Technische Spezifikationen und Schnittstellen zu Lieferanten.",
      production: "Begleitung von Prozessverbesserungen in der Fertigung.",
      erp: "Projektbezogene Material- und Kostenverfolgung im ERP.",
    },
  },
  {
    id: "TEST-TAL-02", title: "Senior Konstruktion",
    markets: ["CH", "AT"], workModel: "Vor Ort / hybrid",
    context: "Entwicklung mechanischer Baugruppen und Maschinen",
    evidence: {
      cad: "3D-Konstruktion, Zeichnungsableitung und Stücklisten.",
      engineering: "Auslegung mechanischer Komponenten.",
      quality: "Konstruktionsprüfungen und technische Dokumentation.",
      projectManagement: "Terminplanung für Entwicklungsteilprojekte.",
    },
  },
  {
    id: "TEST-TAL-03", title: "Business Controlling",
    markets: ["CH", "DE", "AT"], workModel: "Hybrid",
    context: "Budgetierung, Forecasting und Management Reporting",
    evidence: {
      finance: "Budgetprozess, Forecasts und Soll-Ist-Vergleiche.",
      data: "Aufbereitung von Kennzahlen in BI-Dashboards.",
      erp: "Kostenstellen- und Ergebnisanalysen im ERP.",
      projectManagement: "Koordination eines Reporting-Projekts.",
    },
  },
  {
    id: "TEST-TAL-04", title: "HR Business Partner",
    markets: ["DE", "AT"], workModel: "Hybrid",
    context: "HR-Prozesse und Organisationsentwicklung",
    evidence: {
      hr: "Beratung von Führungskräften zu Personalprozessen.",
      recruiting: "Anforderungsprofile und strukturierte Interviews.",
      change: "Begleitung von organisatorischen Veränderungen.",
      projectManagement: "Einführung eines neuen HR-Prozesses.",
    },
  },
  {
    id: "TEST-TAL-05", title: "Produktionsleitung",
    markets: ["CH", "AT"], workModel: "Vor Ort",
    context: "Fertigungsorganisation und kontinuierliche Verbesserung",
    evidence: {
      leadership: "Koordination von Fertigungsteams und Schichtplanung.",
      production: "Verbesserung von Durchlaufzeiten und Abläufen.",
      quality: "Bearbeitung von Qualitätsabweichungen.",
      projectManagement: "Planung von Verbesserungsprojekten.",
      erp: "Fertigungsaufträge und Ressourcenplanung.",
    },
  },
  {
    id: "TEST-TAL-06", title: "Software Engineering",
    markets: ["DE", "CH"], workModel: "Remote / hybrid",
    context: "Webanwendungen und interne Geschäftssysteme",
    evidence: {
      software: "Entwicklung und Wartung von Webanwendungen.",
      data: "Datenaufbereitung und Integration von Schnittstellen.",
      quality: "Automatisierte Softwaretests.",
    },
  },
  {
    id: "TEST-TAL-07", title: "Technische Kundenberatung",
    markets: ["AT", "DE", "CH"], workModel: "Hybrid / vor Ort",
    context: "B2B-Lösungsberatung im Industriebereich",
    evidence: {
      customer: "Bedarfsanalyse und technische Angebotsberatung.",
      engineering: "Klärung technischer Anforderungen.",
      projectManagement: "Koordination von Kundenprojekten.",
    },
  },
  {
    id: "TEST-TAL-08", title: "Qualitäts- und Prozessmanagement",
    markets: ["DE", "AT"], workModel: "Hybrid / vor Ort",
    context: "Industrielle Qualitätsprozesse und Audits",
    evidence: {
      quality: "Interne Audits und Massnahmenverfolgung.",
      production: "Prozessanalyse und kontinuierliche Verbesserung.",
      data: "Auswertung von Prozesskennzahlen.",
      change: "Einführung überarbeiteter Arbeitsabläufe.",
    },
  },
];

export type TalentSearch = {
  role: string;
  market: Market | "all";
  keyword: string;
  skills: TalentSkill[];
  mode: "allProfiles" | "allSkills" | "anySkill";
};

export function emptyTalentSearch(): TalentSearch {
  return { role: "", market: "all", keyword: "", skills: [], mode: "allProfiles" };
}

export function sampleTalentSearch(): TalentSearch {
  return {
    role: "Technische Projektleitung",
    market: "CH",
    keyword: "",
    skills: ["projectManagement", "engineering", "leadership"],
    mode: "anySkill",
  };
}

export function skillEvidence(profile: TalentProfile, skill: TalentSkill): string | null {
  return profile.evidence[skill]?.trim() || null;
}

function normalize(value: string) {
  return value.toLocaleLowerCase("de").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").trim();
}

/** Explicit filters only, stable order, no score or recommendation.
 * The market represents a fictional desired workplace, not nationality.
 * Missing evidence is unknown, not a judgment of ability. */
export function filterTalentProfiles(profiles: readonly TalentProfile[], search: TalentSearch): TalentProfile[] {
  const terms = normalize(search.keyword).split(/[\s,;]+/).filter(Boolean);
  const skills = [...new Set(search.skills)];
  return profiles.filter((profile) => {
    if (search.market !== "all" && !profile.markets.includes(search.market)) return false;
    const searchable = normalize([
      profile.id, profile.title, profile.context, profile.workModel,
      ...TALENT_SKILL_KEYS.flatMap((skill) => {
        const evidence = skillEvidence(profile, skill);
        return evidence ? [TALENT_SKILLS[skill], evidence] : [];
      }),
    ].join(" "));
    if (!terms.every((term) => searchable.includes(term))) return false;
    if (!skills.length || search.mode === "allProfiles") return true;
    return search.mode === "allSkills"
      ? skills.every((skill) => !!skillEvidence(profile, skill))
      : skills.some((skill) => !!skillEvidence(profile, skill));
  }).sort((a, b) => a.id.localeCompare(b.id));
}
