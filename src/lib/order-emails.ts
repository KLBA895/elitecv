import { sendMail } from "@/lib/mailer";

type SendOrderConfirmationEmailParams = {
  customerName: string;
  customerEmail: string;
  packageKey: string;
  language: string;
  addons: string[];
  totalAmount: number;
  accessCode: string | null;
  expiresAt: string | null;
  stripeSessionId: string;
};

const packageLabels: Record<string, string> = {
  basic:
    "CV Check",

  generatorProfessional:
    "EliteCV Professional Generator",

  generatorExecutive:
    "EliteCV Executive Generator",

  professional:
    "Executive CV Service",

  linkedin:
    "LinkedIn Professional",

  premium:
    "Premium",

  elite:
    "Elite",
};

const addonLabels: Record<string, string> = {
  linkedin:
    "LinkedIn Professional",

  coverLetter:
    "Professionelles Motivationsschreiben",

  translation:
    "CV-Ãœbersetzung DE â†” EN",

  referenceAnalysis:
    "Arbeitszeugnis-Analyse",

  express:
    "Express-Bearbeitung 24h",
};

function getPackageLabel(packageKey: string) {
  return packageLabels[packageKey] ?? packageKey;
}

function getAddonLabels(addons: string[]) {
  return addons
    .map((addon) => addonLabels[addon] ?? addon)
    .filter(Boolean);
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("de-CH", {
    style: "currency",
    currency: "CHF",
  }).format(amount);
}

function formatExpiryDate(
  expiresAt: string | null
) {
  if (!expiresAt) {
    return null;
  }

  return new Intl.DateTimeFormat("de-CH", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Zurich",
  }).format(new Date(expiresAt));
}

export async function sendOrderConfirmationEmails({
  customerName,
  customerEmail,
  packageKey,
  language,
  addons,
  totalAmount,
  accessCode,
  expiresAt,
  stripeSessionId,
}: SendOrderConfirmationEmailParams) {
  const packageLabel =
    getPackageLabel(packageKey);

  const includedServicesByPackage: Record<string, string[]> = {
    basic: [
      "Professionelle CV-Analyse",
      "Struktur- & Layout-Feedback",
      "Konkrete Optimierungsempfehlungen",
    ],

    generatorProfessional: [
      "EliteCV Professional Layout",
      "PDF-Export",
      "3 Tage Zugriff",
      "Individuelle Farbauswahl",
      "Deutsch inklusive Â· Englisch + CHF 29",
    ],

    generatorExecutive: [
      "EliteCV Executive Layout",
      "PDF-Export",
      "5 Tage Zugriff",
      "Individuelle Farbauswahl",
      "Deutsch inklusive Â· Englisch + CHF 29",
    ],

    professional: [
      "PersÃ¶nliche Executive-CV-Optimierung",
      "Strategische Karrierepositionierung",
      "Professionelles Executive-Design",
      "PersÃ¶nliche Executive-Beratung",
    ],

    linkedin: [
      "Professionelle LinkedIn-Profilanalyse",
      "Strategische Positionierung & Headline",
      "Optimierung von Info-Bereich & Berufserfahrung",
      "Skills, Keywords & Recruiter-Sichtbarkeit",
      "Individueller LinkedIn-Optimierungsbericht",
      "Professionelles LinkedIn-Banner",
    ],

    premium: [
      "Professionelle CV-Optimierung",
      "Professionelles Premium-CV-Design",
      "LinkedIn Professional inkl. Optimierungsbericht & Banner",
      "Professionelle CV-Ãœbersetzung (DE â†” EN)",
      "1 professionelles Motivationsschreiben inklusive",
      "Priorisierte Bearbeitung innerhalb von 3â€“5 Werktagen",
    ],

    elite: [
      "Strategische Executive-Karrierepositionierung",
      "Individuelle Executive-Karrierestrategie",
      "Executive CV-Optimierung & professionelles Design",
      "LinkedIn Professional inkl. Optimierungsbericht & Banner",
      "Professionelle CV-Ãœbersetzung (DE â†” EN)",
      "CV-, LinkedIn- und Bewerbungsstrategie",
      "PersÃ¶nliche Betreuung",
    ],
  };

  const includedServices =
    includedServicesByPackage[packageKey] ?? [];

  const includedServicesText =
    includedServices.length > 0
      ? includedServices
        .map((service) => `âœ“ ${service}`)
        .join("\n")
      : "GemÃ¤ss gewÃ¤hltem Paket";

  const selectedAddonLabels =
    getAddonLabels(addons);

  const addonsText =
    selectedAddonLabels.length > 0
      ? selectedAddonLabels
        .map((addon) => `+ ${addon}`)
        .join("\n")
      : "Keine zusÃ¤tzlich gebuchten Leistungen";

  const expiryText =
    formatExpiryDate(expiresAt);

  const customerGreeting =
    customerName.trim()
      ? `Guten Tag ${customerName.trim()}`
      : "Guten Tag";

  const internalRecipient =
    process.env.CONTACT_TO;

  if (!customerEmail) {
    throw new Error(
      "Kunden-E-Mail fÃ¼r BestÃ¤tigung fehlt."
    );
  }

  if (!internalRecipient) {
    throw new Error(
      "CONTACT_TO fehlt."
    );
  }

  const accessCodeSection =
    accessCode
      ? `
Ihr Zugangscode:
${accessCode}

GÃ¼ltig bis:
${expiryText ?? "Nicht angegeben"}

Bitte bewahren Sie den Zugangscode sicher auf.
`
      : `
Ihre Zahlung wurde erfolgreich bestÃ¤tigt.

Die weitere Bearbeitung Ihres Auftrags erfolgt persÃ¶nlich.
`;

  await sendMail({
    to: customerEmail,

    subject:
      accessCode
        ? "Ihre EliteCV-Bestellung â€“ persÃ¶nlicher Zugangscode"
        : "Ihre EliteCV-Bestellung wurde bestÃ¤tigt",

    text: `
${customerGreeting}

vielen Dank fÃ¼r Ihre Bestellung bei EliteCV.

Paket:
${packageLabel}

Im Paket enthalten:
${includedServicesText}

Sprache:
${language === "en" ? "Englisch" : "Deutsch"}

ZusÃ¤tzlich gebuchte Leistungen:
${addonsText}

Gesamtbetrag:
${formatCurrency(totalAmount)}
${accessCodeSection}
Freundliche GrÃ¼sse

EliteCV
www.elitecv.ch
    `.trim(),
  });

  await sendMail({
    to: internalRecipient,
    replyTo: customerEmail,

    subject:
      `Neue bezahlte Bestellung â€“ ${packageLabel}`,

    text: `
Neue bezahlte EliteCV-Bestellung

Status:
Bezahlt

Name:
${customerName || "Nicht angegeben"}

E-Mail:
${customerEmail}

Paket:
${packageLabel}

Paket-Key:
${packageKey}

Im Paket enthalten:
${includedServicesText}

Sprache:
${language}

ZusÃ¤tzlich gebuchte Leistungen:
${addonsText}

Gesamtbetrag:
${formatCurrency(totalAmount)}

Zugangscode:
${accessCode || "Kein Zugangscode"}

GÃ¼ltig bis:
${expiryText || "Nicht zutreffend"}

Stripe Session:
${stripeSessionId}
    `.trim(),
  });
}