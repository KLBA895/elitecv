import type { Language, Market } from "./markets";
import type { PriceKey } from "./pricing";

type Bilingual = Record<Language, string>;

interface Product {
  name: Bilingual;
  details: Bilingual[];
  note?: Bilingual;
}

const t = (de: string, en: string): Bilingual => ({ de, en });

const product = (
  name: Bilingual,
  details: Bilingual[],
  note?: Bilingual
): Product => ({ name, details, note });

export const PRODUCTS: Record<PriceKey, Product> = {

  basic: product(t("CV Check", "CV Check"), [
    t("Professionelle CV-Analyse", "Professional CV analysis"),
    t("Struktur- & Layout-Feedback", "Structure & layout feedback"),
    t("Konkrete Optimierungsempfehlungen", "Actionable optimization recommendations"),
  ]),

  generatorProfessional: product(
    t("CV Generator Professional", "CV Generator Professional"),
    [
      t("EliteCV Professional Layout", "EliteCV Professional layout"),
      t("PDF-Export und individuelle Farbauswahl", "PDF export and custom colors"),
      t("3 Tage Zugriff", "3 days of access"),
      t("Deutsch inklusive", "German included"),
    ],
    t("Englische Version optional", "English version optional")
  ),

  generatorExecutive: product(
    t("CV Generator Executive", "CV Generator Executive"),
    [
      t("EliteCV Executive Layout", "EliteCV Executive layout"),
      t("PDF-Export und individuelle Farbauswahl", "PDF export and custom colors"),
      t("5 Tage Zugriff", "5 days of access"),
      t("Deutsch inklusive", "German included"),
    ],
    t("Englische Version optional", "English version optional")
  ),

  professional: product(
    t("Executive CV Service", "Executive CV Service"),
    [
      t("Persönliche Executive-CV-Optimierung", "Personal executive CV optimization"),
      t("Strategische Karrierepositionierung", "Strategic career positioning"),
      t("Professionelles Executive-Design", "Professional executive design"),
      t("Persönliche Executive-Beratung", "Personal executive consultation"),
    ]
  ),

  premium: product(
    t("Premium", "Premium"),
    [
      t("Professionelle CV-Optimierung und Premium-Design", "Professional CV optimization and premium design"),
      t("CV auf Deutsch und Englisch", "CV in German and English"),
      t("LinkedIn-Optimierung mit Report und Banner", "LinkedIn optimization with report and banner"),
      t("Priorisierte Bearbeitung innerhalb von 3–5 Werktagen", "Priority processing within 3–5 business days"),
    ],
    t(
      "Motivationsschreiben optional hinzubuchbar. Separater LinkedIn-Check nicht enthalten.",
      "Cover letters available as optional add-ons. A separate LinkedIn check is not included."
    )
  ),

  elite: product(t("Elite", "Elite"), [
    t("Strategische Executive-Karrierepositionierung", "Strategic executive career positioning"),
    t("Individuelle Executive-Karrierestrategie", "Individual executive career strategy"),
    t("Executive-CV-Optimierung und professionelles Design", "Executive CV optimization and professional design"),
    t("CV auf Deutsch und Englisch", "CV in German and English"),
    t("LinkedIn-Optimierung mit Report und Banner", "LinkedIn optimization with report and banner"),
    t("CV-, LinkedIn- und Bewerbungsstrategie", "CV, LinkedIn and application strategy"),
    t("Persönliche Betreuung", "Personal support"),
  ]),

  linkedin: product(
    t("LinkedIn-Optimierung", "LinkedIn Optimization"),
    [
      t("Professionelle Profilanalyse und Positionierung", "Professional profile analysis and positioning"),
      t("Headline, Info-Bereich und Berufserfahrung", "Headline, About section and work experience"),
      t("Kompetenzen und relevante Recruiter-Keywords", "Skills and relevant recruiter keywords"),
      t("Individueller Optimierungsbericht", "Individual optimization report"),
      t("Professionelles Banner und Empfehlungen zum Profilaufbau", "Professional banner and profile structure recommendations"),
    ]
  ),

  linkedinCheck: product(
    t("LinkedIn-Check", "LinkedIn Check"),
    [
      t("Einmalige Prüfung eines bestehenden oder aktualisierten Profils", "One-time review of an existing or updated profile"),
      t("Kurzes schriftliches Feedback zu Positionierung, Headline und Info-Bereich", "Brief written feedback on positioning, headline and About section"),
      t("Feedback zu Berufserfahrung, Kenntnissen und Gesamteindruck", "Feedback on work experience, skills and overall appearance"),
    ],
    t(
      "Keine Neuerstellung von Texten, Bannern oder Bewerbungsunterlagen. Nicht im Premium-Paket enthalten.",
      "No new profile text, banners or application documents. Not included in Premium."
    )
  ),

  interviewPreparation: product(
    t("Individuelle Interviewvorbereitung", "Individual Interview Preparation"),
    [
      t("Analyse von CV, Stelleninserat, Unternehmen und Zielposition", "Analysis of CV, job advertisement, company and target role"),
      t("Persönliche Vorstellung und 60–90-Sekunden-Pitch", "Personal introduction and 60–90-second pitch"),
      t("Individuelle Motivation und relevante Stärken mit konkreten Beispielen", "Individual motivation and relevant strengths with concrete examples"),
      t("Verhaltensbeispiele, eigene Beiträge, Ergebnisse und Entwicklungsmöglichkeiten", "Behavioral examples, personal contributions, results and development areas"),
      t("Typische Interviewfragen und individuelle Antwortanker", "Typical interview questions and tailored answer outlines"),
      t("Fachliche Themen und gezielte Fragen an das Unternehmen", "Technical topics and targeted questions for the employer"),
      t("Persönlicher Interviewleitfaden als PDF/Word", "Personal interview guide in PDF/Word format"),
    ]
  ),

  interviewSimulation: product(
    t("Interview-Simulation", "Interview Simulation"),
    [
      t("Vorbereitung anhand von CV, Stelleninserat und Unternehmen", "Preparation based on CV, job advertisement and company"),
      t("Realistisches individuelles Probeinterview", "Realistic individual mock interview"),
      t("Motivations-, Fach-, Verhaltensfragen und kritische Rückfragen", "Motivational, technical and behavioral questions and challenging follow-ups"),
      t("Kurzes direktes Feedback zum Gespräch", "Brief direct feedback on the interview"),
    ],
    t(
      "Kein ausführlicher schriftlicher Analysebericht.",
      "No detailed written analysis report."
    )
  ),

  interviewSimulationAnalysis: product(
    t("Interview-Simulation + detaillierte Analyse", "Interview Simulation + Detailed Analysis"),
    [
      t("Individuelle Vorbereitung und vollständige Simulation", "Individual preparation and full simulation"),
      t("Aufzeichnung nur mit ausdrücklicher Zustimmung", "Recording only with explicit consent"),
      t("Auswertung von Antworten, Struktur, Relevanz und Überzeugungskraft", "Review of answers, structure, relevance and persuasiveness"),
      t("Analyse von Motivation, Positionierung und Verhaltensbeispielen", "Analysis of motivation, positioning and behavioral examples"),
      t("Feedback zu Stärken, Entwicklungsfeldern und eigenen Fragen", "Feedback on strengths, development areas and questions for the employer"),
      t("Optimierte Antwortbeispiele auf Basis bestätigter Angaben", "Improved sample answers based on confirmed information"),
      t("Persönlicher Interview-Report mit konkreten Verbesserungsmassnahmen", "Personal interview report with actionable recommendations"),
    ]
  ),

  interviewBundle: product(
    t("Interview-Komplettpaket", "Complete Interview Package"),
    [
      t("Individuelle schriftliche Interviewvorbereitung", "Individual written interview preparation"),
      t("Realistische Interview-Simulation", "Realistic interview simulation"),
      t("Detaillierte Analyse und persönlicher Interview-Report", "Detailed analysis and personal interview report"),
    ]
  ),

  coverLetterSingle: product(
    t("Motivationsschreiben – eine Sprache", "Cover Letter – one language"),
    [
      t("Individuell auf Deutsch oder Englisch", "Individual letter in German or English"),
      t("Initiativbewerbung oder konkrete Stelle", "Speculative application or specific role"),
    ]
  ),

  coverLetterBilingual: product(
    t("Motivationsschreiben – Deutsch und Englisch", "Cover Letter – German and English"),
    [
      t("Beide Sprachversionen für dieselbe Bewerbung", "Both language versions for the same application"),
      t("Initiativbewerbung oder konkrete Stelle", "Speculative application or specific role"),
    ],
    t(
      "Zwei unterschiedliche Zielstellen sind nicht enthalten.",
      "Two different target roles are not included."
    )
  ),

  translation: product(
    t("CV-Übersetzung DE ↔ EN", "CV Translation DE ↔ EN"),
    [
      t("Professionelle Übersetzung des CV", "Professional CV translation"),
    ]
  ),

  referenceAnalysis: product(
    t("Arbeitszeugnisanalyse", "Employment Reference Analysis"),
    [
      t("Schriftliche Einschätzung pro Arbeitszeugnis", "Written assessment per employment reference"),
      t("Tätigkeitsbeschreibung, Leistungs- und Verhaltensbeurteilung", "Job duties, performance and conduct assessment"),
      t("Hinweise auf mögliche Unklarheiten", "Identification of potential ambiguities"),
    ],
    t(
      "Keine Rechtsberatung, kein Arbeitgeberkontakt, keine CV- oder LinkedIn-Anpassungen.",
      "No legal advice, employer contact, CV or LinkedIn edits."
    )
  ),

  express: product(
    t("Express-Bearbeitung", "Express Processing"),
    [
      t("Bearbeitung innerhalb von 24 Stunden", "Processing within 24 hours"),
    ]
  ),

  generatorEnglish: product(
    t("Englische Generator-Version", "English Generator Version"),
    [
      t("Englisch-Zugang für den CV-Generator", "English access for the CV generator"),
    ]
  ),
};

export const PLAN_KEYS = [
  "basic",
  "generatorProfessional",
  "generatorExecutive",
  "professional",
  "premium",
  "elite",
  "linkedin",
  "linkedinCheck",
  "interviewPreparation",
  "interviewSimulation",
  "interviewSimulationAnalysis",
  "interviewBundle",
] as const satisfies readonly PriceKey[];

export const ADDON_KEYS = [
  "linkedin",
  "linkedinCheck",
  "coverLetterSingle",
  "coverLetterBilingual",
  "translation",
  "referenceAnalysis",
  "express",
] as const satisfies readonly PriceKey[];

export type PlanKey = (typeof PLAN_KEYS)[number];
export type AddonKey = (typeof ADDON_KEYS)[number];

export const INCLUDED_ADDONS: Partial<
  Record<PlanKey, readonly AddonKey[]>
> = {
  premium: ["linkedin", "translation"],
  elite: ["linkedin", "translation"],
};

export function getProductForMarket(market: Market, key: PriceKey): Product {
  if (market !== "CH") return PRODUCTS[key];
  if (key === "basic") return {...PRODUCTS[key], name:t("Professional Assessment","Professional Assessment"),note:t("Schriftliche Analyse und Empfehlungen, kein neu erstellter CV.","Written assessment and recommendations, not a newly created CV.")};
  if (key === "professional") return {...PRODUCTS[key], name:t("CV Professional","CV Professional")};
  if (key === "premium") return product(t("CV Premium","CV Premium"), [
    ...PRODUCTS.professional.details,
    t("Ein individuelles Motivationsschreiben in Deutsch oder Englisch inklusive","One tailored cover letter in German or English included"),
  ],t("Zweite Sprachversion des Schreibens + CHF 59. LinkedIn-Check und CV-Übersetzung optional.","Second language version of the letter + CHF 59. LinkedIn check and CV translation optional."));
  return PRODUCTS[key];
}

export function getIncludedAddons(plan: PlanKey, market?: Market): readonly AddonKey[] {
  return market === "CH" && plan === "premium" ? ["coverLetterSingle"] : INCLUDED_ADDONS[plan] ?? [];
}
export function getAvailableAddons(plan: PlanKey, market?: Market): AddonKey[] {
  return ADDON_KEYS.filter(
    (addon) =>
      addon !== plan &&
      (!getIncludedAddons(plan,market).includes(addon) || (market === "CH" && plan === "premium" && addon === "coverLetterSingle"))
  );
}

export function getProductDetails(
  key: PriceKey,
  language: Language
): string[] {
  return PRODUCTS[key].details.map(
    (detail) => detail[language]
  );
}