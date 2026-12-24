import type { Market, Language } from "./markets";

export type InterviewFocus = "hr" | "technical" | "leadership";

export interface InterviewInput {
  market: Market;
  language: Language;
  company: string;
  position: string;
  companyContext: string;
  requirements: string;
  experience: string;
  motivation: string;
  development: string;
  focus: InterviewFocus;
}

export interface InterviewQuestion {
  category: string;
  question: string;
  answerGuide: string;
}

export interface InterviewGuide {
  market: Market;
  language: Language;
  company: string;
  position: string;
  companyContext: string;
  pitch: string[];
  requirements: { requirement: string; possibleEvidence: string[] }[];
  questions: InterviewQuestion[];
  employerQuestions: string[];
  logistics: string[];
  star: { title: string; prompt: string }[];
  preparation: string[];
}

export const EMPTY_INTERVIEW: InterviewInput = {
  market: "CH", language: "de", company: "", position: "", companyContext: "",
  requirements: "", experience: "", motivation: "", development: "", focus: "technical",
};

export const SAMPLE_INTERVIEW: InterviewInput = {
  market: "CH",
  language: "de",
  company: "Alpenwerk Muster AG (fiktiv)",
  position: "Projektleiterin Technik",
  companyContext: "Fiktives Industrieunternehmen mit Fokus auf Anlagenmodernisierung und energieeffiziente Fertigung.",
  requirements: "Technische Projekte von der Planung bis zur Umsetzung koordinieren\nKosten, Termine und Qualität überwachen\nInterdisziplinäre Teams und Lieferanten abstimmen\nProzesse und Energieeffizienz verbessern",
  experience: "Teilprojektleitung einer Anlagenmodernisierung\nKosten- und Terminplanung für technische Projekte\nKoordination eines interdisziplinären Projektteams\nMitwirkung an der Prozessoptimierung",
  motivation: "Technische Projekte eigenverantwortlich gestalten und Verbesserungen messbar machen.",
  development: "Mehr Erfahrung in der strategischen Lieferantensteuerung sammeln.",
  focus: "technical",
};

const STOP_WORDS = new Set([
  "der","die","das","den","dem","des","und","oder","für","von","mit","bei","im","in","zu","zur","zum",
  "auf","an","aus","bis","eine","einer","einen","the","and","for","with","from","into","of","to","a","an","in","on",
]);

function terms(text: string): Set<string> {
  return new Set(
    text.toLocaleLowerCase("de-CH")
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length >= 4 && !STOP_WORDS.has(word))
      .map((word) => word.replace(/(ungen|en|er|e|s)$/u, ""))
      .filter((word) => word.length >= 3)
  );
}

function splitLines(value: string, max: number) {
  return [...new Set(value.split(/\r?\n/).map((line) => line.trim().replace(/^[-•]\s*/, "")).filter(Boolean))].slice(0, max);
}

function checkText(value: string, max: number, required = false) {
  if (typeof value !== "string" || value.length > max || (required && !value.trim())) {
    throw new Error("Bitte die erforderlichen Felder und Textlängen prüfen.");
  }
  return value.trim();
}

function localized(de: boolean, german: string, english: string) {
  return de ? german : english;
}

/** A deterministic, browser-only preparation tool. Not an AI evaluation. */
export function buildInterviewGuide(input: InterviewInput): InterviewGuide {
  if (!["CH", "DE", "AT"].includes(input.market) || !["de", "en"].includes(input.language) ||
      !["hr", "technical", "leadership"].includes(input.focus)) throw new Error("Ungültige Auswahl.");
  const de = input.language === "de";
  const t = (german: string, english: string) => localized(de, german, english);
  const company = checkText(input.company, 120, true);
  const position = checkText(input.position, 120, true);
  const companyContext = checkText(input.companyContext, 1600);
  const requirements = splitLines(checkText(input.requirements, 2400, true), 8);
  const experience = splitLines(checkText(input.experience, 2400, true), 8);
  const motivation = checkText(input.motivation, 1000);
  const development = checkText(input.development, 1000);
  if (!requirements.length || !experience.length) throw new Error("Bitte mindestens eine Anforderung und ein Erfahrungsbeispiel angeben.");

  // Keyword overlap is only a prompt for manual review. It is not a
  // qualification score, equivalence determination or hiring recommendation.
  const mappedRequirements = requirements.map((requirement) => {
    const target = terms(requirement);
    const possibleEvidence = experience.map((entry) => ({
      entry,
      overlap: [...terms(entry)].filter((word) => target.has(word)).length,
    })).filter((item) => item.overlap > 0)
      .sort((a, b) => b.overlap - a.overlap).slice(0, 2).map((item) => item.entry);
    return { requirement, possibleEvidence };
  });

  const questions: InterviewQuestion[] = [
    {
      category: t("Einstieg & Positionierung", "Introduction & positioning"),
      question: t(`Stellen Sie sich in 60–90 Sekunden vor. Weshalb passt Ihr Profil zur Position «${position}» bei «${company}»?`, `Introduce yourself in 60–90 seconds. Why does your background fit the role of "${position}" at "${company}"?`),
      answerGuide: t("Beschreiben Sie Ihre aktuelle Ausrichtung, zwei relevante Erfahrungen und den konkreten Beitrag zur Zielposition. Keine unbestätigten Erfolge behaupten.", "Outline your professional direction, two relevant experiences and your potential contribution. Do not claim unverified achievements."),
    },
    {
      category: t("Motivation", "Motivation"),
      question: t(`Warum möchten Sie gerade bei «${company}» arbeiten und welche Aufgaben der Position sprechen Sie an?`, `Why do you want to work at "${company}" and which responsibilities attract you?`),
      answerGuide: motivation
        ? t(`Ihr angegebener Ausgangspunkt: «${motivation}». Konkretisieren Sie ihn mit überprüften Informationen zur Firma und zur Stelle.`, `Your stated starting point: "${motivation}". Connect it to verified information about the employer and role.`)
        : t("Formulieren Sie einen persönlichen Grund, einen Bezug zum Unternehmen und einen fachlichen Mehrwert.", "Describe a personal reason, a connection to the employer and a professional contribution."),
    },
    ...mappedRequirements.map(({ requirement, possibleEvidence }) => ({
      category: t("Stellenbezogene Fachfrage", "Role-specific question"),
      question: t(`Eine Anforderung lautet «${requirement}». Wie würden Sie diese Aufgabe angehen? Nennen Sie ein konkretes Beispiel aus Ihrer Erfahrung.`, `One requirement is "${requirement}". How would you approach it? Give a concrete example from your experience.`),
      answerGuide: possibleEvidence.length
        ? t(`Mögliche Anknüpfungspunkte aus Ihren Angaben: ${possibleEvidence.join(" / ")}. Prüfen Sie die Passung und erläutern Sie Situation, eigenen Beitrag und belegbares Ergebnis.`, `Possible links to your supplied experience: ${possibleEvidence.join(" / ")}. Verify relevance and explain the situation, your contribution and a verifiable result.`)
        : t("Noch kein eindeutiger Stichwortbezug gefunden. Ergänzen Sie ein passendes, tatsächliches Beispiel oder erklären Sie offen, wie Sie die Anforderung erlernen würden.", "No clear keyword overlap was found. Add a relevant real example or explain honestly how you would develop the required skill."),
    })),
    {
      category: t("Verhalten & Zusammenarbeit", "Behavior & collaboration"),
      question: t("Beschreiben Sie eine schwierige Zusammenarbeit oder einen Konflikt. Wie haben Sie reagiert und was hat sich dadurch verändert?", "Describe a difficult collaboration or conflict. How did you respond and what changed as a result?"),
      answerGuide: t("Wählen Sie ein konkretes Beispiel. Schildern Sie die Situation neutral, Ihre eigene Handlung, die Wirkung und eine Lernerkenntnis.", "Choose a concrete example. Explain the situation neutrally, your own action, the outcome and what you learned."),
    },
    {
      category: t("Entwicklung", "Development"),
      question: t("Welches fachliche oder persönliche Entwicklungsfeld sehen Sie bei sich und wie arbeiten Sie daran?", "Which professional or personal development area do you see, and how are you working on it?"),
      answerGuide: development
        ? t(`Ihr Entwicklungsfeld: «${development}». Erläutern Sie konkrete Lernmassnahmen und wie Sie Fortschritte überprüfen.`, `Your stated development area: "${development}". Describe concrete learning actions and how you track progress.`)
        : t("Wählen Sie ein echtes Entwicklungsfeld, erklären Sie Ihre konkrete Massnahme und den bisherigen Fortschritt.", "Choose a genuine development area, explain your concrete action and progress."),
    },
  ];

  if (companyContext) {
    questions.push({
      category: t("Unternehmensbezug", "Employer context"),
      question: t(`Im vorgegebenen Firmenkontext für «${company}» steht: «${companyContext}». Was könnte das für die Aufgaben der Zielposition bedeuten und welche Rückfragen hätten Sie?`, `The provided context for "${company}" states: "${companyContext}". What might this mean for the role's responsibilities, and which follow-up questions would you ask?`),
      answerGuide: t("Trennen Sie bestätigte Fakten von eigenen Annahmen. Benennen Sie mögliche Auswirkungen auf die Rolle und formulieren Sie gezielte Rückfragen, statt unbekannte Unternehmensinformationen zu behaupten.", "Separate verified facts from assumptions. Explain possible implications for the role and prepare targeted questions rather than claiming unknown company information."),
    });
  }

  if (input.focus === "technical") {
    questions.push({
      category: t("Fachliche Fallfrage", "Technical scenario"),
      question: t(`Wie würden Sie als «${position}» ein komplexes Problem mit unvollständigen Informationen analysieren und die nächsten Schritte priorisieren?`, `As "${position}", how would you analyze a complex problem with incomplete information and prioritize next steps?`),
      answerGuide: t("Ziel, Rahmenbedingungen und Annahmen klären. Ursachen und Alternativen strukturieren. Risiken, Qualität und Messgrössen berücksichtigen. Entscheidungen nachvollziehbar begründen.", "Clarify goals, constraints and assumptions. Structure causes and alternatives. Consider risks, quality and metrics. Explain decisions clearly."),
    });
  } else if (input.focus === "leadership") {
    questions.push({
      category: t("Führung & Verantwortung", "Leadership & responsibility"),
      question: t(`Wie würden Sie im neuen Unternehmen Prioritäten setzen, Erwartungen abstimmen und unterschiedliche Interessen im Team zusammenführen?`, "How would you set priorities, align expectations and bring together different interests within the team?"),
      answerGuide: t("Ausgangslage, gemeinsame Ziele, Rollen, Kommunikation und Entscheidungsweg klären. Ein reales Führungs- oder Koordinationsbeispiel verwenden.", "Clarify the context, shared objectives, roles, communication and decisions. Use a real leadership or coordination example."),
    });
  } else {
    questions.push({
      category: t("Personalgespräch", "HR interview"),
      question: t("Welche Arbeitsbedingungen, Entwicklungsmöglichkeiten und Aufgaben sind für Sie wichtig? Warum möchten Sie wechseln?", "Which working conditions, development opportunities and responsibilities matter to you? Why do you want a change?"),
      answerGuide: t("Bleiben Sie sachlich. Verbinden Sie die Wechselmotivation mit fachlichen Zielen und realistischen Erwartungen.", "Stay factual. Connect your motivation for change to professional goals and realistic expectations."),
    });
  }

  const employerQuestions = [
    t(`Welche Ergebnisse erwarten Sie von «${position}» in den ersten drei bis sechs Monaten?`, `What outcomes do you expect from "${position}" in the first three to six months?`),
    t("Wie ist die Zusammenarbeit mit dem Team und den wichtigsten Schnittstellen organisiert?", "How is collaboration with the team and key interfaces organized?"),
    t(`Welche Priorität hat die Anforderung «${requirements[0]}» im Arbeitsalltag?`, `What priority does the requirement "${requirements[0]}" have in day-to-day work?`),
    t("Wie werden Erfolg, Qualität und Entwicklung in dieser Rolle beurteilt?", "How are success, quality and development assessed in this role?"),
    t("Wie sieht der weitere Auswahlprozess aus?", "What are the next stages of the selection process?"),
  ];

  const logistics = input.market === "CH"
    ? [t("Lohnvorstellung in CHF und Bezugszeitraum klären.", "Clarify salary expectations in CHF and the reference period."), t("Pensum, Arbeitsort und Eintrittstermin vorbereiten.", "Prepare workload, work location and start date.")]
    : [t("Bruttogehaltsvorstellung in EUR vorbereiten, Monats- oder Jahresbezug klären.", "Prepare gross salary expectations in EUR and clarify the monthly or annual reference."), t("Arbeitszeit, Arbeitsort, Eintrittstermin und enthaltene Zahlungen klären.", "Clarify working hours, location, start date and included payments.")];

  return {
    market: input.market, language: input.language, company, position, companyContext,
    pitch: [
      t("Wer bin ich beruflich? Aktuelle Tätigkeit oder Schwerpunkt in einem Satz.", "Who am I professionally? Current role or focus in one sentence."),
      t(`Welche Erfahrung bringe ich mit? Ausgangspunkte: ${experience.slice(0, 2).join(" / ")}.`, `What experience do I bring? Starting points: ${experience.slice(0, 2).join(" / ")}.`),
      t(`Was kann ich zur Position «${position}» beitragen? Bezug zu ${requirements[0]} herstellen.`, `What can I contribute to "${position}"? Connect to ${requirements[0]}.`),
      t("Warum diese Position und dieses Unternehmen? Motivation konkret und glaubwürdig formulieren.", "Why this role and employer? Make your motivation specific and credible."),
    ],
    requirements: mappedRequirements,
    questions,
    employerQuestions,
    logistics,
    star: [
      { title: t("Situation", "Situation"), prompt: t("Was war die konkrete Ausgangslage?", "What was the specific context?") },
      { title: t("Aufgabe", "Task"), prompt: t("Welche Verantwortung oder Zielsetzung hatten Sie?", "What responsibility or objective did you have?") },
      { title: t("Handlung", "Action"), prompt: t("Was haben Sie persönlich getan und warum?", "What did you personally do and why?") },
      { title: t("Ergebnis", "Result"), prompt: t("Was wurde erreicht? Welche Belege oder Lernerkenntnisse gibt es?", "What was achieved? What evidence or learning can you share?") },
    ],
    preparation: [
      t("Stelleninserat und Arbeitgeberinformationen prüfen. Keine Firmenfakten ungeprüft übernehmen.", "Verify the vacancy and employer information. Do not use unchecked company facts."),
      t("Für die wichtigsten Anforderungen je ein belastbares Beispiel vorbereiten.", "Prepare a substantiated example for the key requirements."),
      t("Eigene Fragen priorisieren und die Vorstellung laut üben.", "Prioritize questions for the employer and practice your introduction aloud."),
      ...logistics,
    ],
  };
}
