import type { Market, Language } from "./markets";

export const GUIDE_KEYS = [
  "lebenslauf",
  "anschreiben",
  "ats",
  "linkedin",
  "interview",
  "zeugnisse",
] as const;

export type GuideKey = (typeof GUIDE_KEYS)[number];

export interface MarketGuide {
  key: GuideKey;
  title: string;
  summary: string;
  sections: { heading: string; text: string }[];
  checklist: string[];
  sources: { label: string; url: string }[];
}

type Localized = Record<Language, string>;

interface GuideContent {
  key: GuideKey;
  topic: Localized;
  summary: Localized;
  sections: { heading: Localized; text: Localized }[];
  checklist: Localized[];
}

const t = (de: string, en: string): Localized => ({ de, en });

const countries: Record<Market, Localized> = {
  CH: t("Schweiz", "Switzerland"),
  DE: t("Deutschland", "Germany"),
  AT: t("Österreich", "Austria"),
};

const content: GuideContent[] = [
  {
    key: "lebenslauf",
    topic: t("Professioneller Lebenslauf", "Professional CV"),
    summary: t(
      "Zeigen Sie auf einen Blick, welche Erfahrung, Kompetenzen und Ergebnisse Sie für Ihre Zielposition mitbringen.",
      "Show at a glance which experience, skills and results make you a strong candidate for your target role."
    ),
    sections: [
      {
        heading: t("Klare Struktur", "Clear structure"),
        text: t(
          "Beginnen Sie mit Ihren Kontaktdaten und einem kurzen, auf die Zielrolle abgestimmten Profil. Stellen Sie anschliessend Berufserfahrung und Ausbildung mit der jeweils neuesten Station zuerst dar. Ergänzen Sie relevante Fachkenntnisse, IT-Kenntnisse, Sprachen und Zertifikate.",
          "Start with your contact details and a short profile tailored to the target role. List experience and education with the most recent entry first. Add relevant technical, digital and language skills, plus certifications."
        ),
      },
      {
        heading: t("Ergebnisse statt Aufgabenlisten", "Results beyond job duties"),
        text: t(
          "Nennen Sie bei wichtigen Stationen konkrete Beiträge: Welches Problem haben Sie gelöst, welchen Beitrag haben Sie geleistet und welches Ergebnis ist entstanden? Verwenden Sie Zahlen nur, wenn Sie diese nachvollziehbar belegen können.",
          "Describe meaningful contributions: what problem did you solve, what did you personally contribute and what was the outcome? Use figures only when you can substantiate them."
        ),
      },
      {
        heading: t("Design und Umfang", "Design and length"),
        text: t(
          "Ein gut lesbarer Lebenslauf von ein bis zwei Seiten ist ein sinnvoller Ausgangspunkt. Umfang und Detailtiefe hängen von Ihrer Erfahrung und der ausgeschriebenen Position ab. Prüfen Sie Abstände, Datumsformate und die Darstellung auf unterschiedlichen Geräten.",
          "A readable one- or two-page CV is a useful starting point. Adapt its length and detail to your experience and the advertised role. Check spacing, date formats and readability across devices."
        ),
      },
    ],
    checklist: [
      t("Zielposition im Profil erkennbar", "Target role clear in the profile"),
      t("Relevante Erfolge und Kompetenzen belegt", "Relevant achievements and skills supported"),
      t("Daten und Kontaktdaten geprüft", "Dates and contact details checked"),
      t("Datei im verlangten Format gespeichert", "File saved in the requested format"),
    ],
  },
  {
    key: "anschreiben",
    topic: t("Individuelles Bewerbungsschreiben", "Tailored cover letter"),
    summary: t(
      "Verbinden Sie Ihre Motivation mit den konkreten Anforderungen der Stelle und dem Nutzen für das Unternehmen.",
      "Connect your motivation to the role's requirements and the value you can offer the employer."
    ),
    sections: [
      {
        heading: t("Stelle und Unternehmen verstehen", "Understand the role and employer"),
        text: t(
          "Notieren Sie die wichtigsten Anforderungen aus dem Stelleninserat. Informieren Sie sich auf der Firmenwebsite über Produkte, Dienstleistungen und aktuelle Schwerpunkte. Wählen Sie zwei oder drei passende Beispiele aus Ihrer Erfahrung.",
          "Identify the key requirements in the vacancy. Research the employer's products, services and priorities. Select two or three relevant examples from your experience."
        ),
      },
      {
        heading: t("Motivation konkret formulieren", "Make motivation specific"),
        text: t(
          "Erklären Sie, weshalb gerade diese Position für Sie interessant ist. Verbinden Sie Ihre fachlichen Stärken mit konkreten Beiträgen und zeigen Sie, wie Sie die Aufgaben angehen würden. Vermeiden Sie austauschbare Floskeln.",
          "Explain why this particular position appeals to you. Relate your strengths to concrete contributions and explain how you would approach the responsibilities. Avoid generic phrases."
        ),
      },
      {
        heading: t("Initiativbewerbung", "Speculative applications"),
        text: t(
          "Auch ohne ausgeschriebene Stelle braucht Ihre Bewerbung eine klare Zielrichtung. Nennen Sie den gewünschten Tätigkeitsbereich und begründen Sie, weshalb Ihr Profil zum Unternehmen passt. Schreiben Sie kompakt und persönlich.",
          "Even without an advertised vacancy, define a clear objective. State the desired area of work and explain why your profile fits the employer. Keep the letter concise and personal."
        ),
      },
    ],
    checklist: [
      t("Unternehmen und Zielposition korrekt", "Employer and target role correct"),
      t("Konkrete Motivation und passende Beispiele", "Specific motivation and relevant examples"),
      t("Keine erfundenen Qualifikationen", "No invented qualifications"),
      t("Anrede und Rechtschreibung geprüft", "Salutation and spelling checked"),
    ],
  },
  {
    key: "ats",
    topic: t("ATS-orientierte Bewerbung", "ATS-friendly applications"),
    summary: t(
      "Gestalten Sie Ihren Lebenslauf so, dass Menschen und Bewerbermanagementsysteme die relevanten Informationen gut erfassen können.",
      "Make relevant information easy to find for both recruiters and applicant tracking systems."
    ),
    sections: [
      {
        heading: t("Lesbare Informationen", "Readable information"),
        text: t(
          "Nutzen Sie verständliche Abschnittstitel, normal auswählbaren Text und eine eindeutige Reihenfolge. Wichtige Informationen sollten nicht ausschliesslich in Bildern, Symbolen oder schwer lesbaren Grafiken stehen.",
          "Use familiar headings, selectable text and a clear reading order. Do not place essential information exclusively in images, icons or hard-to-read graphics."
        ),
      },
      {
        heading: t("Passende Schlüsselbegriffe", "Relevant keywords"),
        text: t(
          "Vergleichen Sie die Anforderungen der Stelle mit Ihrem Profil. Verwenden Sie passende Fachbegriffe aus der Ausschreibung, wenn diese Ihre tatsächlichen Kompetenzen beschreiben. Verzichten Sie auf künstliche Keyword-Listen.",
          "Compare the vacancy requirements with your profile. Use relevant terminology from the job description where it reflects your actual skills. Avoid artificial keyword stuffing."
        ),
      },
      {
        heading: t("Datei und Portal prüfen", "Check file and portal"),
        text: t(
          "Beachten Sie das vom Arbeitgeber verlangte Dateiformat. Kontrollieren Sie bei einem PDF, ob der Text auswählbar ist, und prüfen Sie automatisch übernommene Angaben im Bewerbungsportal. Ein ATS-orientiertes Layout garantiert weder eine bestimmte Bewertung noch eine Einladung.",
          "Follow the employer's requested file format. For PDFs, check that text is selectable and review information imported by the application portal. An ATS-friendly layout cannot guarantee a score or interview."
        ),
      },
    ],
    checklist: [
      t("Konventionelle Abschnittstitel", "Conventional section headings"),
      t("Wichtige Informationen als Text", "Essential information available as text"),
      t("Relevante Fachbegriffe ehrlich verwendet", "Relevant terminology used honestly"),
      t("Automatisch übernommene Daten kontrolliert", "Automatically imported details reviewed"),
    ],
  },
  {
    key: "linkedin",
    topic: t("LinkedIn-Profil optimieren", "Optimize your LinkedIn profile"),
    summary: t(
      "Positionieren Sie sich mit einem konsistenten beruflichen Profil für passende Kontakte und Karrierechancen.",
      "Build a consistent professional profile for relevant networking and career opportunities."
    ),
    sections: [
      {
        heading: t("Headline und berufliche Positionierung", "Headline and positioning"),
        text: t(
          "Beschreiben Sie Ihre berufliche Ausrichtung, relevante Fachgebiete und den Mehrwert Ihrer Erfahrung. Eine aussagekräftige Headline hilft, Ihr Profil einzuordnen, ohne nur Ihren aktuellen Jobtitel zu wiederholen.",
          "Describe your professional direction, relevant areas of expertise and the value of your experience. A meaningful headline helps people understand your profile beyond your current job title."
        ),
      },
      {
        heading: t("Info-Bereich und Berufserfahrung", "About section and experience"),
        text: t(
          "Fassen Sie im Info-Bereich Ihre Spezialisierung, Stärken und beruflichen Ziele verständlich zusammen. Ergänzen Sie bei wichtigen Positionen nachvollziehbare Leistungen und Ergebnisse. Stimmen Sie Daten und Qualifikationen mit Ihrem Lebenslauf ab.",
          "Summarize your specialization, strengths and career goals in the About section. Add verifiable achievements and results to key roles. Keep dates and qualifications consistent with your CV."
        ),
      },
      {
        heading: t("Sichtbarkeit und Vertraulichkeit", "Visibility and confidentiality"),
        text: t(
          "Wählen Sie relevante Kompetenzen, ein geeignetes Profilbild und ein zur beruflichen Positionierung passendes Banner. Prüfen Sie Ihre Sichtbarkeitseinstellungen und veröffentlichen Sie keine vertraulichen Unternehmens- oder Kundendaten.",
          "Choose relevant skills, a suitable profile photo and a banner aligned with your positioning. Review your visibility settings and avoid publishing confidential employer or client information."
        ),
      },
    ],
    checklist: [
      t("Klare Headline und aussagekräftiger Info-Bereich", "Clear headline and meaningful About section"),
      t("Berufserfahrung mit konkreten Beiträgen", "Experience with concrete contributions"),
      t("Profil und Lebenslauf konsistent", "Profile and CV consistent"),
      t("Privatsphäre und Vertraulichkeit geprüft", "Privacy and confidentiality reviewed"),
    ],
  },
  {
    key: "interview",
    topic: t("Individuelle Interviewvorbereitung", "Individual interview preparation"),
    summary: t(
      "Bereiten Sie sich auf Ihr konkretes Unternehmen, Ihre Zielposition und Ihre persönliche Ausgangslage vor.",
      "Prepare for your specific employer, target position and individual professional background."
    ),
    sections: [
      {
        heading: t("Profil, Firma und Stelle analysieren", "Analyze profile, employer and role"),
        text: t(
          "Vergleichen Sie Ihren Lebenslauf mit dem Stelleninserat. Ermitteln Sie die wichtigsten Aufgaben sowie die Erwartungen an die Rolle. Recherchieren Sie die Firma und leiten Sie plausible fachliche, persönliche und situative Interviewfragen ab.",
          "Compare your CV with the vacancy. Identify the key responsibilities and expectations. Research the employer and derive plausible technical, personal and situational interview questions."
        ),
      },
      {
        heading: t("Persönliche Vorstellung und Antworten", "Personal introduction and answers"),
        text: t(
          "Üben Sie eine persönliche Vorstellung von etwa 60 bis 90 Sekunden. Bereiten Sie konkrete Beispiele anhand von Situation, Aufgabe, Handlung und Ergebnis vor. Denken Sie auch über Wechselmotivation, Stärken, Entwicklungsfelder und anspruchsvolle Rückfragen nach.",
          "Practice a personal introduction of approximately 60 to 90 seconds. Prepare examples using situation, task, action and result. Consider your motivation for changing roles, strengths, development areas and challenging follow-up questions."
        ),
      },
      {
        heading: t("Simulation und eigene Fragen", "Simulation and your own questions"),
        text: t(
          "Simulieren Sie das Gespräch mit realistischen Rückfragen, statt Antworten auswendig zu lernen. Prüfen Sie anschliessend Relevanz, Struktur und Verständlichkeit Ihrer Antworten. Bereiten Sie eigene Fragen zu Aufgaben, Team, Erwartungen und Entwicklungsmöglichkeiten vor.",
          "Simulate the interview with realistic follow-up questions instead of memorizing answers. Review their relevance, structure and clarity afterwards. Prepare questions about responsibilities, team, expectations and development opportunities."
        ),
      },
    ],
    checklist: [
      t("Firma, Stelle und eigenes Profil analysiert", "Employer, role and personal profile analyzed"),
      t("Persönliche Vorstellung eingeübt", "Personal introduction practiced"),
      t("Konkrete Erfahrungsbeispiele vorbereitet", "Concrete experience examples prepared"),
      t("Eigene Fragen und Rahmenbedingungen geklärt", "Own questions and practical expectations prepared"),
    ],
  },
  {
    key: "zeugnisse",
    topic: t("Arbeitszeugnisse richtig einordnen", "Understand employment references"),
    summary: t(
      "Prüfen Sie Tätigkeiten, Leistungsangaben und mögliche Unklarheiten in Ihren beruflichen Nachweisen.",
      "Review responsibilities, performance statements and possible ambiguities in your employment documents."
    ),
    sections: [
      {
        heading: t("Inhalt und Vollständigkeit", "Content and completeness"),
        text: t(
          "Vergleichen Sie die Angaben zum Beschäftigungszeitraum, zur Funktion und zu den tatsächlichen Aufgaben mit Ihrer Berufserfahrung. Prüfen Sie, ob wesentliche Verantwortlichkeiten nachvollziehbar beschrieben sind.",
          "Compare dates, role and actual responsibilities with your work history. Check whether important responsibilities are described clearly."
        ),
      },
      {
        heading: t("Leistung und Verhalten", "Performance and conduct"),
        text: t(
          "Falls das Zeugnis Aussagen zu Leistung oder Verhalten enthält, betrachten Sie die Formulierungen im Zusammenhang. Einzelne Wörter allein erlauben keine zuverlässige Bewertung. Fehlen solche Aussagen, lässt sich daraus nicht automatisch eine Leistungsnote ableiten.",
          "Where a reference includes statements about performance or conduct, interpret them in context. Isolated words alone do not permit a reliable evaluation. If such statements are absent, do not automatically infer a performance rating."
        ),
      },
      {
        heading: t("Unklarheiten dokumentieren", "Document ambiguities"),
        text: t(
          "Halten Sie widersprüchliche Angaben und offene Fragen fest. Eine schriftliche Einschätzung kann bei der Vorbereitung Ihrer Bewerbung helfen. Sie ersetzt keine Rechtsberatung und enthält keine Garantie über die Auslegung durch Dritte.",
          "Record inconsistent details and unresolved questions. A written review can support your application preparation. It is not legal advice and cannot guarantee how third parties interpret a document."
        ),
      },
    ],
    checklist: [
      t("Zeitraum, Funktion und Tätigkeiten geprüft", "Dates, role and duties checked"),
      t("Aussagen im Kontext betrachtet", "Statements considered in context"),
      t("Unklarheiten und Abweichungen dokumentiert", "Ambiguities and discrepancies documented"),
      t("Vertrauliche Angaben geschützt", "Confidential information protected"),
    ],
  },
];

const localAdvice: Record<Market, Record<GuideKey, Localized>> = {
  CH: {
    lebenslauf: t("Für Schweizer Bewerbungsdossiers sind Lebenslauf und relevante Nachweise auf die Stelle abzustimmen. Orientieren Sie sich bei Foto, Beilagen und Sprache an der Ausschreibung. Verwenden Sie in deutschen Unterlagen Schweizer Rechtschreibung.", "For Swiss applications, align your CV and supporting documents with the vacancy. Follow its instructions on photographs, attachments and language. Use Swiss spelling for German-language documents."),
    anschreiben: t("In der Schweiz ist die Bezeichnung Motivationsschreiben verbreitet. Richten Sie die Unterlagen auf die Anforderungen des Unternehmens aus und achten Sie auf die Schweizer Schreibweise.", "In Switzerland, a cover letter is often called a Motivationsschreiben. Tailor the documents to the employer's requirements and use Swiss German spelling conventions when writing in German."),
    ats: t("Übernehmen Sie passende Begriffe aus Schweizer Stelleninseraten und beschreiben Sie Schweizer Abschlüsse und Fachqualifikationen nachvollziehbar.", "Use relevant terminology from Swiss job ads and describe Swiss qualifications and credentials clearly."),
    linkedin: t("Geben Sie Ihren gewünschten Arbeitsort und beruflichen Schwerpunkt in der Schweiz korrekt an. Wählen Sie Deutsch oder Englisch entsprechend Ihrer Zielbranche und den Arbeitgebern.", "Specify your preferred Swiss work location and professional focus accurately. Choose German or English according to the target industry and employers."),
    interview: t("Klären Sie insbesondere Arbeitspensum, Arbeitsort und Eintrittstermin. Bereiten Sie Ihre Lohnvorstellung in CHF vor und geben Sie an, auf welchen Zeitraum und welches Pensum sie sich bezieht.", "Clarify workload, location and start date. Prepare salary expectations in CHF, specifying the payment period and workload they refer to."),
    zeugnisse: t("Ordnen Sie relevante Arbeitszeugnisse Ihrem beruflichen Werdegang zu. Prüfen Sie bei einem umfangreichen Dossier, welche Nachweise für die Zielposition und gemäss Ausschreibung tatsächlich benötigt werden.", "Match relevant Swiss employment references to your work history. For a large application dossier, determine which documents are genuinely needed for the role and requested by the employer."),
  },
  DE: {
    lebenslauf: t("Für Bewerbungen in Deutschland eignet sich häufig ein tabellarischer Lebenslauf in umgekehrt chronologischer Reihenfolge. Ein Bewerbungsfoto ist freiwillig. Beachten Sie die ausdrücklich verlangten Unterlagen.", "For applications in Germany, a tabular CV in reverse chronological order is often appropriate. An application photo is optional. Follow the employer's stated document requirements."),
    anschreiben: t("In Deutschland wird das Bewerbungsschreiben häufig als Anschreiben bezeichnet. Ein zusätzliches Motivationsschreiben ist davon zu unterscheiden und sollte nur ergänzt werden, wenn es verlangt wird oder einen erkennbaren Mehrwert bietet.", "In Germany, the cover letter is commonly called an Anschreiben. A separate motivation letter is distinct and should be added when requested or clearly useful."),
    ats: t("Verwenden Sie passende Berufs- und Qualifikationsbezeichnungen aus deutschen Stellenanzeigen. Erklären Sie ausländische Abschlüsse verständlich, ohne eine nicht bestätigte Gleichwertigkeit anzugeben.", "Use appropriate job and qualification terminology from German vacancies. Explain foreign qualifications clearly without claiming unverified equivalence."),
    linkedin: t("Richten Sie Ihr Profil auf die gewünschten Positionen und Regionen in Deutschland aus. Verwenden Sie passende deutsche oder englische Fachbegriffe und erklären Sie internationale Bildungsabschlüsse.", "Focus your profile on target positions and regions in Germany. Use relevant German or English professional terminology and explain international educational qualifications."),
    interview: t("Bereiten Sie eine klare Bruttogehaltsvorstellung in EUR vor und benennen Sie den Zeitraum. Klären Sie Arbeitszeit, Arbeitsort, Eintrittstermin und die nächsten Schritte des Auswahlverfahrens.", "Prepare clear gross salary expectations in EUR and specify the period. Clarify working hours, location, start date and the next stages of recruitment."),
    zeugnisse: t("Wählen Sie die für die Zielstelle relevanten Arbeitszeugnisse und Qualifikationsnachweise. Halten Sie Rückfragen zu Tätigkeitsbeschreibungen und Aussagen zur Leistung getrennt fest.", "Select employment references and qualification documents relevant to the target position. Record questions about responsibilities separately from those about performance statements."),
  },
  AT: {
    lebenslauf: t("Für Österreich empfiehlt das AMS eine übersichtliche Struktur mit aktuellen beruflichen Stationen zuerst. Ein Bewerbungsfoto ist verbreitet, aber nicht verpflichtend. Stimmen Sie die Unterlagen auf das Stellenangebot ab.", "For Austria, the AMS recommends a clear structure starting with recent experience. Application photos are common but optional. Tailor the documents to the job offer."),
    anschreiben: t("In Österreich sind die Bezeichnungen Bewerbungsschreiben und Anschreiben gebräuchlich. Orientieren Sie sich an der konkreten Ausschreibung und belegen Sie, wie Ihre Qualifikationen zu den Aufgaben passen.", "In Austria, Bewerbungsschreiben and Anschreiben are common terms for the cover letter. Follow the vacancy and demonstrate how your qualifications match its responsibilities."),
    ats: t("Verwenden Sie passende Begriffe aus österreichischen Stellenangeboten. Erläutern Sie internationale Ausbildungen und Abschlüsse, ohne ihre formale Gleichwertigkeit vorauszusetzen.", "Use relevant terms from Austrian vacancies. Explain international education and qualifications without assuming formal equivalence."),
    linkedin: t("Richten Sie Ihr Profil auf Ihre österreichische Zielregion und Branche aus. Beschreiben Sie relevante Fachkenntnisse und Ausbildungen verständlich für lokale Arbeitgeber.", "Focus your profile on your Austrian target region and industry. Describe relevant qualifications and skills in terms local employers can understand."),
    interview: t("Bereiten Sie Ihre Bruttogehaltsvorstellung in EUR vor. Klären Sie, ob im Gespräch von Monats- oder Jahresgehalt gesprochen wird und welche Zahlungen darin enthalten sind. Fragen Sie nach Arbeitszeit, Arbeitsort und Eintrittstermin.", "Prepare gross salary expectations in EUR. Clarify whether the discussion concerns monthly or annual pay and which payments are included. Ask about working hours, location and start date."),
    zeugnisse: t("In Österreich ist die Bezeichnung Dienstzeugnis üblich. Prüfen Sie insbesondere Beschäftigungsdauer und Tätigkeiten. Falls Leistungs- oder Verhaltensaussagen fehlen, erfinden Sie keine Bewertung und leiten Sie daraus keine sichere Note ab.", "In Austria, the term Dienstzeugnis is commonly used. Review the employment period and duties in particular. If performance or conduct statements are absent, do not invent an assessment or infer a definite rating."),
  },
};

const swissSource = {
  label: "arbeit.swiss – Bewerbungstipps",
  url: "https://www.arbeit.swiss/de/stellensuchende/bewerbungstipps",
};
const germanSources: Partial<Record<GuideKey, { label: string; url: string }>> = {
  lebenslauf: { label: "Bundesagentur für Arbeit – Lebenslauf", url: "https://www.arbeitsagentur.de/bildung/bewerbung/lebenslauf" },
  anschreiben: { label: "Bundesagentur für Arbeit – Bewerbungsunterlagen", url: "https://www.arbeitsagentur.de/bildung/bewerbung/bewerbungsunterlagen" },
  interview: { label: "Bundesagentur für Arbeit – Vorstellungsgespräch", url: "https://www.arbeitsagentur.de/arbeitslos-arbeit-finden/bewerbungstraining/vorstellungsgespraech-und-auswahltests" },
  zeugnisse: { label: "Bundesagentur für Arbeit – Bewerbungsunterlagen", url: "https://www.arbeitsagentur.de/bildung/bewerbung/bewerbungsunterlagen" },
};
const austrianSources: Partial<Record<GuideKey, { label: string; url: string }>> = {
  lebenslauf: { label: "AMS – Lebenslauf", url: "https://www.ams.at/arbeitsuchende/richtig-bewerben/ansprechender-lebenslauf" },
  anschreiben: { label: "AMS – Bewerbungsschreiben", url: "https://www.ams.at/arbeitsuchende/richtig-bewerben/das-bewerbungs--oder-anschreiben" },
  interview: { label: "AMS – Vorstellungsgespräch", url: "https://www.ams.at/arbeitsuchende/richtig-bewerben/vorstellungsgespraech" },
  zeugnisse: { label: "AMS – E-Mail-Bewerbung", url: "https://www.ams.at/arbeitsuchende/richtig-bewerben/e-mail-bewerbung" },
};

function marketSpelling(value: string, market: Market, language: Language): string {
  // Shared copy starts in Swiss German; localize only the words with ß
  // that actually occur in this module, without replacing arbitrary "ss".
  if (market === "CH" || language !== "de") return value;
  return value
    .replaceAll("anschliessend", "anschließend")
    .replaceAll("ausschliesslich", "ausschließlich")
    .replaceAll("gemäss", "gemäß");
}

export function getMarketGuides(market: Market, language: Language): MarketGuide[] {
  const read = (value: Localized) => marketSpelling(value[language], market, language);
  return content.map((item) => {
    const topic = market === "AT" && item.key === "zeugnisse"
      ? t("Dienstzeugnisse richtig einordnen", "Understand Austrian employment references")
      : market === "CH" && item.key === "anschreiben"
        ? t("Individuelles Motivationsschreiben", "Tailored cover letter")
        : market === "DE" && item.key === "anschreiben"
          ? t("Individuelles Anschreiben", "Tailored cover letter")
          : item.topic;

    const officialSource = market === "CH"
      ? (["lebenslauf", "anschreiben", "interview", "zeugnisse"].includes(item.key) ? swissSource : undefined)
      : market === "DE" ? germanSources[item.key] : austrianSources[item.key];

    return {
      key: item.key,
      title: read(topic),
      summary: read(item.summary),
      sections: [
        ...item.sections.map((section) => ({
          heading: read(section.heading),
          text: read(section.text),
        })),
        {
          heading: language === "de"
            ? "Hinweise für " + countries[market].de
            : "Tips for " + countries[market].en,
          text: read(localAdvice[market][item.key]),
        },
      ],
      checklist: item.checklist.map(read),
      sources: officialSource ? [{ ...officialSource }] : [],
    };
  });
}

export function getMarketGuide(
  market: Market,
  language: Language,
  key: string
): MarketGuide | undefined {
  return getMarketGuides(market, language).find((guide) => guide.key === key);
}
