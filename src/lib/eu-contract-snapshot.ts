// Contract copy version 2026-12-30. Preserve accepted versions; never regenerate
// an existing order's contract from subsequently edited website content.
import { EU_IMMEDIATE_CONSENT_VERSION } from "./eu-order-details";
import { getProductForMarket } from "./eu-preview-products";
import { MARKETS } from "./markets";
import { MARKET_TERMS } from "./market-content";
import { formatMarketPrice } from "./order-pricing";
import type { prepareStripeOrder } from "./eu-live-order";

type Market = "DE" | "AT";
type Quote = ReturnType<typeof prepareStripeOrder>["quote"];
export const EU_CONTRACT_COPY_VERSION = "eu-contract-2026-12-30-v1";
export const EU_AGB = {
  DE: [
      { title: "1. Anbieter und Geltungsbereich", paragraphs: ["Diese Allgemeinen Geschäftsbedingungen gelten für Bestellungen von Verbraucherinnen, Verbrauchern und Unternehmern auf elitecv.de. Anbieter und Vertragspartner ist Klaudio Batinić, handelnd unter der Geschäftsbezeichnung EliteCV, Schulgutstrasse 1, 8953 Dietikon, Schweiz, E-Mail info@elitecv.ch.", "EliteCV ist ein in der Schweiz niedergelassener Anbieter. Eine Niederlassung in Deutschland wird mit diesen Angaben nicht behauptet. Zwingende deutsche und europäische Verbraucherschutzvorschriften bleiben anwendbar."] },
      { title: "2. Leistungen", paragraphs: ["EliteCV bietet insbesondere die Analyse und Optimierung von Lebensläufen, die Erstellung von Bewerbungsunterlagen, Motivationsschreiben, LinkedIn-Leistungen, Interviewvorbereitung sowie digitale Generator-Leistungen an. Der konkrete Leistungsumfang ergibt sich aus der zum Bestellzeitpunkt angezeigten Produktbeschreibung und der individuellen Bestellübersicht.", "EliteCV schuldet eine fachgerechte Dienstleistung, jedoch weder eine Einladung zu einem Vorstellungsgespräch noch eine Einstellung oder einen bestimmten Karriereerfolg."] },
      { title: "3. Vertragsschluss", paragraphs: ["Die Darstellung der Leistungen ist eine Aufforderung zur Abgabe einer Bestellung und noch kein verbindliches Angebot von EliteCV. Mit dem Absenden der Bestellung gibt der Kunde ein verbindliches Angebot ab. Der Vertrag kommt durch eine ausdrückliche Auftragsbestätigung oder durch die Annahme der Zahlung zustande.", "Vor Abgabe der Bestellung werden die wesentlichen Merkmale der Leistung, der Gesamtpreis einschließlich Steuern und etwaiger Zusatzkosten sowie die Zahlungsweise angezeigt. Die Schaltfläche zum Abschluss der Bestellung muss eindeutig auf die Zahlungspflicht hinweisen."] },
      { title: "4. Preise und Zahlung", paragraphs: ["Alle auf elitecv.de ausgewiesenen Preise verstehen sich in Euro (EUR). Es gilt der Preis, der zum Zeitpunkt der Bestellung im Checkout angezeigt wird. Die Zahlung erfolgt über die im Checkout angebotenen Zahlungsmethoden, insbesondere über Stripe. Zahlungsdaten werden grundsätzlich durch den Zahlungsdienstleister verarbeitet.", "Etwaige Umsatzsteuer wird entsprechend der für die konkrete Leistung und den Leistungsort geltenden steuerlichen Behandlung ausgewiesen."] },
      { title: "5. Bearbeitung und Bereitstellung", paragraphs: ["Die Bearbeitung beginnt nach Annahme des Auftrags und – sofern vorgesehen – nach erfolgreicher Zahlung. Individuelle Lieferfristen werden im Bestellprozess oder in der Auftragsbestätigung mitgeteilt. Digitale Zugänge und Dateien werden elektronisch bereitgestellt.", "Der Kunde ist dafür verantwortlich, richtige und vollständige Angaben sowie gut lesbare Unterlagen zu übermitteln. Verzögerungen aufgrund fehlender oder unrichtiger Informationen können die Bearbeitungszeit verlängern."] },
      { title: "6. Korrekturen", paragraphs: ["Jeder individuell erstellte Auftrag beinhaltet eine kostenlose Korrekturrunde, wenn sie innerhalb von fünf Kalendertagen nach Zustellung der fertigen Unterlagen angefordert wird. Sie umfasst kleinere Anpassungen auf Grundlage der ursprünglich übermittelten Informationen.", "Neue Informationen, zusätzliche Dokumente, ein Wechsel der Zielposition oder umfangreiche Neugestaltungen sind nicht Teil dieser Korrekturrunde und können als Zusatzleistung angeboten werden. Gesetzliche Mängelrechte bleiben unberührt."] },
      { title: "7. Widerrufsrecht und vorzeitiger Leistungsbeginn", paragraphs: ["Verbrauchern steht bei Fernabsatzverträgen grundsätzlich ein gesetzliches Widerrufsrecht von 14 Tagen zu. Einzelheiten und gesetzliche Ausnahmen sind in der gesonderten Widerrufsbelehrung unter /widerrufsrecht erläutert.", "EliteCV beginnt eine Dienstleistung vor Ablauf der Widerrufsfrist nur, wenn der Verbraucher dies ausdrücklich verlangt. Das Widerrufsrecht erlischt bei entgeltlichen Dienstleistungen erst nach vollständiger Erbringung und nur, wenn die gesetzlichen Voraussetzungen einschließlich ausdrücklicher Zustimmung und Bestätigung der Kenntnis vom Rechtsverlust erfüllt sind. Für digitale Inhalte gelten die gesonderten gesetzlichen Voraussetzungen."] },
      { title: "8. Nutzungsrechte und Zugang", paragraphs: ["Individuell erstellte Unterlagen dürfen vom Kunden für eigene Bewerbungs- und berufliche Zwecke genutzt werden. Vorbestehende Vorlagen, Software, Generator-Technik und Markenrechte von EliteCV verbleiben bei EliteCV. Zugangscodes sind persönlich und dürfen nicht an Dritte weitergegeben werden."] },
      { title: "9. Haftung", paragraphs: ["EliteCV haftet unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie bei Verletzung von Leben, Körper oder Gesundheit. Bei leicht fahrlässiger Verletzung wesentlicher Vertragspflichten ist die Haftung auf den vertragstypischen, vorhersehbaren Schaden begrenzt. Zwingende gesetzliche Haftung, insbesondere nach dem Produkthaftungsgesetz, bleibt unberührt."] },
      { title: "10. Verbraucherstreitigkeiten", paragraphs: ["EliteCV ist nicht verpflichtet und derzeit nicht bereit, an einem Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen."] },
      { title: "11. Anwendbares Recht", paragraphs: ["Es gilt deutsches Recht. Bei Verbrauchern gilt diese Rechtswahl nur insoweit, als dadurch nicht der Schutz entzogen wird, der ihnen durch zwingende Bestimmungen des Rechts ihres gewöhnlichen Aufenthaltsstaates gewährt wird. Für Verbraucher gelten die gesetzlichen Gerichtsstände."] },
    ],
  AT: [
      { title: "1. Anbieter und Geltungsbereich", paragraphs: ["Diese Allgemeinen Geschäftsbedingungen gelten für Bestellungen auf elitecv.at. Anbieter und Vertragspartner ist Klaudio Batinić, handelnd unter der Geschäftsbezeichnung EliteCV, Schulgutstrasse 1, 8953 Dietikon, Schweiz, E-Mail info@elitecv.ch.", "EliteCV ist ein in der Schweiz niedergelassener Anbieter. Eine Niederlassung in Österreich wird mit diesen Angaben nicht behauptet. Zwingende österreichische und europäische Verbraucherschutzvorschriften bleiben anwendbar."] },
      { title: "2. Leistungen", paragraphs: ["EliteCV bietet die Analyse und Optimierung von Lebensläufen, die Erstellung von Bewerbungsunterlagen und Motivationsschreiben, LinkedIn-Leistungen, Interviewvorbereitung und digitale Generator-Leistungen an. Der konkrete Umfang ergibt sich aus der Produktbeschreibung und der Bestellübersicht.", "Ein bestimmter Bewerbungserfolg, eine Einladung zu einem Gespräch oder eine Einstellung wird nicht geschuldet."] },
      { title: "3. Vertragsschluss", paragraphs: ["Die Darstellung der Leistungen ist eine Einladung zur Abgabe einer Bestellung. Mit dem Absenden gibt der Kunde ein verbindliches Angebot ab. Der Vertrag kommt durch Auftragsbestätigung oder Annahme der Zahlung zustande.", "Vor dem Bestellabschluss werden die wesentlichen Merkmale, der Gesamtpreis einschließlich anwendbarer Abgaben und die Zahlungsweise angezeigt. Die Bestellschaltfläche muss eindeutig auf die Zahlungspflicht hinweisen."] },
      { title: "4. Preise und Zahlung", paragraphs: ["Alle Preise auf elitecv.at werden in Euro (EUR) ausgewiesen. Maßgeblich ist der im Checkout angezeigte Gesamtpreis. Die Zahlung erfolgt über die angebotenen Zahlungsmethoden, insbesondere Stripe.", "Die steuerliche Behandlung und ein allfälliger Umsatzsteuerausweis richten sich nach den für die konkrete Leistung geltenden gesetzlichen Vorschriften."] },
      { title: "5. Bearbeitung und Bereitstellung", paragraphs: ["Die Bearbeitung beginnt nach Vertragsannahme und gegebenenfalls erfolgreicher Zahlung. Individuelle Lieferfristen werden im Bestellprozess oder in der Auftragsbestätigung mitgeteilt. Digitale Zugänge und Dateien werden elektronisch bereitgestellt.", "Der Kunde hat richtige und vollständige Informationen sowie gut lesbare Unterlagen bereitzustellen."] },
      { title: "6. Korrekturen und Gewährleistung", paragraphs: ["Eine kostenlose Korrekturrunde kann innerhalb von fünf Kalendertagen nach Zustellung der fertigen Unterlagen angefordert werden und umfasst kleinere Anpassungen auf Grundlage der ursprünglich gelieferten Angaben.", "Neue Informationen, zusätzliche Dokumente oder umfangreiche Neugestaltungen können gesondert angeboten werden. Gesetzliche Gewährleistungs- und sonstige Verbraucherrechte bleiben ausdrücklich unberührt."] },
      { title: "7. Rücktrittsrecht", paragraphs: ["Verbrauchern steht bei Fernabsatzverträgen grundsätzlich ein Rücktrittsrecht von 14 Tagen nach dem FAGG zu. Einzelheiten, Ausnahmen und die Möglichkeit eines vorzeitigen Leistungsbeginns sind in der gesonderten Rücktrittsbelehrung unter /widerrufsrecht beschrieben.", "Bei Dienstleistungen erlischt das Rücktrittsrecht erst nach vollständiger Vertragserfüllung und nur bei vorheriger ausdrücklicher Zustimmung zum vorzeitigen Beginn sowie der gesetzlich erforderlichen Bestätigung der Kenntnis vom Verlust des Rücktrittsrechts. Für digitale Inhalte gelten gesonderte Voraussetzungen."] },
      { title: "8. Nutzungsrechte", paragraphs: ["Individuell erstellte Unterlagen dürfen für eigene Bewerbungs- und berufliche Zwecke verwendet werden. Vorbestehende Vorlagen, Software, Generator-Technik und Markenrechte verbleiben bei EliteCV. Zugangscodes sind persönlich und nicht übertragbar."] },
      { title: "9. Haftung und Gewährleistung", paragraphs: ["Es gelten die gesetzlichen Gewährleistungs- und Haftungsbestimmungen. Eine Einschränkung zwingender Verbraucherrechte, insbesondere nach dem KSchG und ABGB, erfolgt nicht."] },
      { title: "10. Anwendbares Recht und Gerichtsstand", paragraphs: ["Es gilt österreichisches Recht. Bei Verbrauchern gilt diese Rechtswahl nur insoweit, als dadurch nicht der Schutz entzogen wird, der ihnen durch zwingende Bestimmungen des Rechts ihres gewöhnlichen Aufenthaltsstaates gewährt wird. Zwingende Verbrauchergerichtsstände bleiben unberührt."] },
    ],
};

export function withdrawalCopy(market: Market) {
  const de = market === "DE";
  const right = de ? "Widerrufsrecht" : "Rücktrittsrecht";
  return [
    right + " – Verbraucherinformationen",
    "Sie können den Vertrag innerhalb von 14 Tagen ab Vertragsschluss ohne Angabe von Gründen " + (de ? "widerrufen." : "auflösen (Rücktritt).") + " Für die Einhaltung der Frist genügt es, die Erklärung vor ihrem Ablauf abzusenden.",
    "Richten Sie Ihre eindeutige Erklärung an Klaudio Batinić, EliteCV, Schulgutstrasse 1, 8953 Dietikon, Schweiz; E-Mail: info@elitecv.ch; Telefon: +41 76 331 46 24. Sie können auch die elektronische Funktion unter " + MARKETS[market].baseUrl + "/widerrufsrecht nutzen. Das Muster unten ist freiwillig.",
    "Bei wirksamer Ausübung des Rechts erstatten wir alle erhaltenen Zahlungen spätestens 14 Tage nach Eingang Ihrer Erklärung. Wir verwenden das ursprüngliche Zahlungsmittel, sofern nicht ausdrücklich etwas anderes vereinbart wurde. Ihnen entstehen dadurch keine zusätzlichen Entgelte.",
    "Falls Sie ausdrücklich einen Leistungsbeginn innerhalb der Frist verlangt haben, kann bei Ausübung des Rechts ein gesetzlich zulässiger, angemessener Betrag für den bis zur Erklärung erbrachten Anteil der Dienstleistung anfallen. Das Recht erlischt bei entgeltlichen Dienstleistungen erst mit vollständiger Erfüllung, sofern die gesetzlichen Voraussetzungen erfüllt sind und Sie ausdrücklich den vorzeitigen Beginn verlangt sowie Ihre Kenntnis vom Rechtsverlust bestätigt haben.",
    "Für nicht auf einem körperlichen Datenträger bereitgestellte digitale Inhalte gelten gesonderte Voraussetzungen für einen Rechtsverlust, insbesondere die ausdrückliche vorherige Zustimmung zur vorzeitigen Bereitstellung, die Bestätigung der Kenntnis des dadurch eintretenden Rechtsverlusts und die erforderliche Vertragsbestätigung. Der Zugangscode eines interaktiven Generators allein bewirkt keinen automatischen Rechtsverlust. Gesetzliche Mängelrechte bleiben bestehen.",
    "Muster" + (de ? "-Widerrufsformular" : "-Rücktrittsformular"),
    "An Klaudio Batinić, EliteCV, Schulgutstrasse 1, 8953 Dietikon, Schweiz, info@elitecv.ch",
    de ? "Hiermit widerrufe ich den von mir abgeschlossenen Vertrag über folgende Dienstleistung: ______" : "Hiermit trete ich von dem von mir abgeschlossenen Vertrag über folgende Dienstleistung zurück: ______",
    "Bestellt am: ______\nName: ______\nAnschrift: ______\nDatum: ______\nUnterschrift (nur bei Erklärung auf Papier): ______",
  ].join("\n\n");
}

export function createEuContractSnapshot(market: Market, quote: Quote): string {
  const lang = quote.interfaceLanguage;
  const lines = quote.lines.map(line => {
    const product = getProductForMarket(market,line.key);
    const label = line.key === "referenceAnalysis" ? MARKET_TERMS[market][lang].referenceAnalysisName : product.name[lang];
    return [label + " × " + line.quantity + ": " + formatMarketPrice(market,line.totalCents), ...product.details.map(d => "  - " + d[lang])].join("\n");
  });
  return [
    "EliteCV | " + market + " | " + EU_CONTRACT_COPY_VERSION,
    "Klaudio Batinić, EliteCV, Schulgutstrasse 1, 8953 Dietikon, Schweiz\ninfo@elitecv.ch | +41 76 331 46 24",
    lang === "de" ? "Bestellumfang" : "Order details",
    ...lines,
    (lang === "de" ? "Gesamtpreis: " : "Total price: ") + formatMarketPrice(market,quote.totalCents) + "\n" + (lang === "de" ? "Einmalige Zahlung über Stripe. Dokumentsprache: " : "One-time payment via Stripe. Document language: ") + quote.documentLanguage.toUpperCase() + (quote.coverLetterLanguages.length ? "\n" + (lang === "de" ? "Motivationsschreiben: " : "Cover letter: ") + quote.coverLetterLanguages.join(", ").toUpperCase() : ""),
    "Einwilligungsversion / Consent version: " + EU_IMMEDIATE_CONSENT_VERSION,
    "Allgemeine Geschäftsbedingungen (Deutsch) – Stand 30.12.2026",
    ...EU_AGB[market].map(s => [s.title,...s.paragraphs].join("\n\n")),
    withdrawalCopy(market),
  ].join("\n\n");
}
