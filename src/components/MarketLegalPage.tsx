"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

type Market = "DE" | "AT";
type Page = "agb" | "impressum" | "datenschutz" | "widerruf";

const operator = {
  name: "Klaudio Batinić",
  address: ["Schulgutstrasse 1", "8953 Dietikon", "Schweiz"],
  email: "info@elitecv.ch",
};

const laws = {
  DE: {
    country: "Deutschland",
    consumerLaw: "Bürgerliches Gesetzbuch (BGB), insbesondere §§ 312 ff., 355 ff. und 327 ff., sowie das Einführungsgesetz zum BGB (EGBGB)",
    withdrawal: "§§ 312g, 355 und 356 BGB",
    service: "§ 356 Abs. 4 BGB",
    digital: "§ 356 Abs. 6 BGB",
    imprint: "§ 5 Digitale-Dienste-Gesetz (DDG)",
    venue: "Für Verbraucher gelten die gesetzlichen Gerichtsstände. Eine Gerichtsstandsvereinbarung zulasten von Verbrauchern wird nicht getroffen.",
    law: "Es gilt deutsches Recht. Bei Verbrauchern gilt diese Rechtswahl nur insoweit, als dadurch nicht der Schutz entzogen wird, der ihnen durch zwingende Bestimmungen des Rechts ihres gewöhnlichen Aufenthaltsstaates gewährt wird.",
    authority: "Eine Beschwerde kann bei der zuständigen Datenschutzaufsichtsbehörde des jeweiligen Bundeslandes eingereicht werden.",
  },
  AT: {
    country: "Österreich",
    consumerLaw: "Fern- und Auswärtsgeschäfte-Gesetz (FAGG), Konsumentenschutzgesetz (KSchG), Verbrauchergewährleistungsgesetz (VGG), ABGB und einschlägige unionsrechtliche Vorschriften",
    withdrawal: "§§ 11 ff. FAGG",
    service: "§ 18 Abs. 1 Z 1 FAGG",
    digital: "§ 18 Abs. 1 Z 11 FAGG",
    imprint: "§ 5 E-Commerce-Gesetz (ECG)",
    venue: "Für Verbraucher gelten die gesetzlichen Gerichtsstände. Zwingende österreichische Verbrauchergerichtsstände bleiben unberührt.",
    law: "Es gilt österreichisches Recht. Bei Verbrauchern gilt diese Rechtswahl nur insoweit, als dadurch nicht der Schutz entzogen wird, der ihnen durch zwingende Bestimmungen des Rechts ihres gewöhnlichen Aufenthaltsstaates gewährt wird.",
    authority: "Eine Beschwerde kann bei der österreichischen Datenschutzbehörde (DSB) eingebracht werden.",
  },
};

const sections: Record<Market, Record<Exclude<Page, "widerruf">, { title: string; paragraphs: string[] }[]>> = {
  DE: {
    agb: [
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
    impressum: [
      { title: "Anbieter gemäß § 5 DDG", paragraphs: ["EliteCV – Geschäftsbezeichnung", "Inhaber und Diensteanbieter: Klaudio Batinić", "Schulgutstrasse 1, 8953 Dietikon, Schweiz", "E-Mail: info@elitecv.ch", "Telefon: +41 76 331 46 24", "EliteCV wird von einem in der Schweiz niedergelassenen Einzelanbieter betrieben. Eine deutsche Niederlassung wird nicht behauptet."] },
      { title: "Verantwortlich für den Inhalt", paragraphs: ["Klaudio Batinić, Anschrift wie oben."] },
      { title: "Weitere Angaben", paragraphs: ["Umsatzsteuer-Identifikationsnummer: nur anzugeben, sofern eine solche für den Anbieter erteilt wurde. Eine deutsche USt-IdNr. ist uns derzeit nicht als bestätigt bekannt.", "Registereintrag: Ein deutscher Handelsregistereintrag wird nicht behauptet."] },
      { title: "EU-Datenschutzvertretung", paragraphs: ["Sofern die Benennungspflicht nach Art. 27 DSGVO greift, muss hier vor Aufnahme des regulären Angebots eine in der EU niedergelassene Datenschutzvertretung mit Name, Postanschrift und E-Mail-Adresse ergänzt werden. Diese Angabe ist derzeit noch offen; die EU-Veröffentlichung ist deshalb rechtlich noch nicht freigabefertig."] },
    ],
    datenschutz: [
      { title: "1. Verantwortlicher", paragraphs: ["Verantwortlicher im Sinne der Datenschutz-Grundverordnung (DSGVO) ist Klaudio Batinić, handelnd unter EliteCV, Schulgutstrasse 1, 8953 Dietikon, Schweiz, E-Mail: info@elitecv.ch.", "EU-Vertretung nach Art. 27 DSGVO: sofern die gesetzliche Benennungspflicht greift, sind Name, Anschrift und E-Mail-Adresse der EU-Vertretung hier zu ergänzen. Diese Angabe ist vor dem regulären EU-Angebot zu klären."] },
      { title: "2. Daten und Zwecke", paragraphs: ["Wir verarbeiten Kontakt- und Bestelldaten (z. B. Name, E-Mail-Adresse, Rechnungs- und Zahlungsstatus), Angaben zu beruflichem Werdegang und Zielpositionen sowie Dokumente, die Sie für die gewünschte Dienstleistung hochladen. Zudem können technische Nutzungsdaten und Server-Protokolle verarbeitet werden.", "Die Verarbeitung dient der Beantwortung von Anfragen, Angebotserstellung, Vertragsdurchführung, Erstellung und Übermittlung der bestellten Bewerbungsunterlagen, Zahlungsabwicklung, IT-Sicherheit sowie der Erfüllung gesetzlicher Pflichten."] },
      { title: "3. Rechtsgrundlagen", paragraphs: ["Die Verarbeitung erfolgt – abhängig vom Zweck – zur Durchführung vorvertraglicher Maßnahmen und des Vertrags (Art. 6 Abs. 1 lit. b DSGVO), zur Erfüllung rechtlicher Pflichten (lit. c), aufgrund berechtigter Interessen an einem sicheren und wirtschaftlichen Betrieb (lit. f) oder aufgrund einer Einwilligung (lit. a), insbesondere soweit eine Einwilligung für nicht notwendige Analyse- oder Marketingtechnologien erforderlich ist.", "Bitte übermitteln Sie keine besonderen Kategorien personenbezogener Daten, insbesondere Gesundheitsdaten, sofern diese nicht ausnahmsweise für den konkreten Auftrag erforderlich sind."] },
      { title: "4. Empfänger und Dienstleister", paragraphs: ["Zur Bereitstellung der Website und der Auftragsabwicklung können technische Dienstleister eingesetzt werden, insbesondere Vercel (Hosting und Auslieferung), Supabase (Datenbank und Dokumentenspeicherung) sowie Stripe (Zahlungsabwicklung). Soweit E-Mail-Dienste oder weitere Anbieter eingesetzt werden, erhalten diese Daten nur im erforderlichen Umfang.", "Die konkrete Verarbeitung durch diese Anbieter richtet sich nach den jeweils geltenden Auftragsverarbeitungsverträgen und Datenschutzhinweisen der Anbieter."] },
      { title: "5. Drittlandübermittlungen", paragraphs: ["Da EliteCV in der Schweiz niedergelassen ist, können Daten in die Schweiz übermittelt werden. Die Schweiz verfügt über einen Angemessenheitsbeschluss der Europäischen Kommission. Bei weiteren Übermittlungen in Staaten ohne angemessenes Datenschutzniveau werden die gesetzlich erforderlichen Garantien, insbesondere Standardvertragsklauseln, eingesetzt, soweit erforderlich. Die konkreten Speicher- und Verarbeitungsregionen der eingesetzten Dienstleister sind vor dem Livebetrieb zu überprüfen."] },
      { title: "6. Speicherdauer", paragraphs: ["Wir speichern personenbezogene Daten nur so lange, wie es für die genannten Zwecke erforderlich ist. Vertrags- und Rechnungsdaten werden entsprechend den anwendbaren gesetzlichen Aufbewahrungsfristen gespeichert. Bewerbungsunterlagen und Arbeitsdokumente werden gelöscht, sobald sie für die Leistungserbringung und die Abwicklung möglicher Ansprüche nicht mehr benötigt werden, soweit keine gesetzlichen Pflichten entgegenstehen. Konkrete Löschfristen richten sich nach dem jeweiligen Auftrag und den gesetzlichen Anforderungen."] },
      { title: "7. Ihre Rechte", paragraphs: ["Sie haben nach Maßgabe der DSGVO insbesondere Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch. Eine erteilte Einwilligung können Sie jederzeit mit Wirkung für die Zukunft widerrufen. Außerdem können Sie sich bei einer zuständigen Datenschutzaufsichtsbehörde beschweren.", "Kontakt für Datenschutzanfragen: info@elitecv.ch."] },
      { title: "8. Cookies und Reichweitenmessung", paragraphs: ["Technisch notwendige Speichertechnologien können für den Betrieb der Website eingesetzt werden. Analyse- und Marketingtechnologien dürfen nur im Rahmen der jeweils geltenden Einwilligungs- und Telekommunikationsvorschriften eingesetzt werden. Die tatsächliche Konfiguration der eingesetzten Analyse- und Cookie-Technologien ist vor dem Livebetrieb zu prüfen."] },
      { title: "9. Sicherheit und Aktualisierung", paragraphs: ["Wir treffen angemessene technische und organisatorische Maßnahmen zum Schutz der Daten. Diese Erklärung wird angepasst, wenn sich Verarbeitungen, Dienstleister oder rechtliche Anforderungen ändern."] },
    ],
  },
  AT: {
    agb: [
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
    impressum: [
      { title: "Diensteanbieter gemäß § 5 ECG", paragraphs: ["EliteCV – Geschäftsbezeichnung", "Inhaber und Diensteanbieter: Klaudio Batinić", "Schulgutstrasse 1, 8953 Dietikon, Schweiz", "E-Mail: info@elitecv.ch", "Telefon: +41 76 331 46 24", "EliteCV wird von einem in der Schweiz niedergelassenen Einzelanbieter betrieben. Eine österreichische Niederlassung wird nicht behauptet."] },
      { title: "Verantwortlich für den Inhalt", paragraphs: ["Klaudio Batinić, Anschrift wie oben."] },
      { title: "Weitere Angaben", paragraphs: ["Firmenbuchnummer und Firmenbuchgericht: kein österreichischer Firmenbucheintrag wird behauptet.", "Umsatzsteuer-Identifikationsnummer: nur anzugeben, sofern eine solche für den Anbieter erteilt wurde. Eine österreichische UID ist uns derzeit nicht als bestätigt bekannt."] },
      { title: "EU-Datenschutzvertretung", paragraphs: ["Sofern die Benennungspflicht nach Art. 27 DSGVO greift, muss hier vor Aufnahme des regulären Angebots eine in der EU niedergelassene Datenschutzvertretung mit Name, Postanschrift und E-Mail-Adresse ergänzt werden. Diese Angabe ist derzeit noch offen; die EU-Veröffentlichung ist deshalb rechtlich noch nicht freigabefertig."] },
    ],
    datenschutz: [
      { title: "1. Verantwortlicher", paragraphs: ["Verantwortlicher im Sinne der DSGVO ist Klaudio Batinić, handelnd unter EliteCV, Schulgutstrasse 1, 8953 Dietikon, Schweiz, E-Mail: info@elitecv.ch.", "EU-Vertretung nach Art. 27 DSGVO: sofern die gesetzliche Benennungspflicht greift, sind Name, Anschrift und E-Mail-Adresse der EU-Vertretung hier zu ergänzen. Diese Angabe ist vor dem regulären EU-Angebot zu klären."] },
      { title: "2. Daten und Zwecke", paragraphs: ["Wir verarbeiten Kontakt- und Bestelldaten, berufliche Angaben, Zielpositionen sowie Unterlagen, die Sie zur Erbringung der gewünschten Dienstleistung hochladen. Außerdem können technische Nutzungsdaten und Server-Protokolle anfallen.", "Die Verarbeitung erfolgt zur Bearbeitung von Anfragen, Vertragsdurchführung, Erstellung und Übermittlung der bestellten Unterlagen, Zahlungsabwicklung, IT-Sicherheit und Erfüllung gesetzlicher Pflichten."] },
      { title: "3. Rechtsgrundlagen", paragraphs: ["Rechtsgrundlagen sind je nach Zweck Art. 6 Abs. 1 lit. b DSGVO (Vertrag und vorvertragliche Maßnahmen), lit. c (rechtliche Pflichten), lit. f (berechtigte Interessen) und lit. a (Einwilligung), insbesondere bei einwilligungsbedürftigen Analyse- oder Marketingtechnologien.", "Bitte übermitteln Sie keine besonderen Kategorien personenbezogener Daten, insbesondere Gesundheitsdaten, sofern diese nicht ausnahmsweise für den konkreten Auftrag erforderlich sind."] },
      { title: "4. Empfänger und Dienstleister", paragraphs: ["Zur technischen Bereitstellung und Auftragsabwicklung können Vercel (Hosting), Supabase (Datenbank und Dokumentenspeicherung) und Stripe (Zahlungsabwicklung) eingesetzt werden. Weitere technische oder E-Mail-Dienstleister erhalten Daten nur, soweit dies erforderlich ist.", "Die Verarbeitung durch Dienstleister richtet sich nach den jeweils geltenden Auftragsverarbeitungsverträgen und Datenschutzhinweisen."] },
      { title: "5. Übermittlung in Drittländer", paragraphs: ["EliteCV ist in der Schweiz niedergelassen. Die Schweiz verfügt über einen Angemessenheitsbeschluss der Europäischen Kommission. Bei Übermittlungen in weitere Staaten ohne angemessenes Datenschutzniveau werden, soweit erforderlich, geeignete Garantien wie Standardvertragsklauseln eingesetzt. Die konkreten Speicherregionen der Dienstleister sind vor dem Livebetrieb zu überprüfen."] },
      { title: "6. Speicherdauer", paragraphs: ["Daten werden nur so lange gespeichert, wie dies für den jeweiligen Zweck erforderlich ist. Vertrags- und Rechnungsdaten bleiben im Umfang gesetzlicher Aufbewahrungspflichten gespeichert. Bewerbungsunterlagen werden gelöscht, sobald sie für die Leistungserbringung und die Abwicklung möglicher Ansprüche nicht mehr benötigt werden, sofern keine gesetzlichen Pflichten entgegenstehen."] },
      { title: "7. Rechte und Beschwerde", paragraphs: ["Sie haben nach Maßgabe der DSGVO insbesondere Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch. Einwilligungen können jederzeit mit Wirkung für die Zukunft widerrufen werden.", "Datenschutzanfragen: info@elitecv.ch. Sie können sich außerdem bei der österreichischen Datenschutzbehörde (DSB) beschweren."] },
      { title: "8. Cookies und Reichweitenmessung", paragraphs: ["Technisch notwendige Technologien können für den Betrieb der Website eingesetzt werden. Analyse- und Marketingtechnologien dürfen nur unter Beachtung der anwendbaren Einwilligungs- und Telekommunikationsvorschriften eingesetzt werden. Die tatsächliche Cookie- und Analysekonfiguration ist vor dem Livebetrieb zu prüfen."] },
      { title: "9. Sicherheit und Änderungen", paragraphs: ["Wir treffen angemessene technische und organisatorische Sicherheitsmaßnahmen. Diese Erklärung wird bei Änderungen der Datenverarbeitungen, Dienstleister oder rechtlichen Anforderungen aktualisiert."] },
    ],
  },
};

export default function MarketLegalPage({ market, page, preview = false }: { market: Market; page: Page; preview?: boolean }) {
  const [formState, setFormState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [formError, setFormError] = useState("");
  const [pendingWithdrawal, setPendingWithdrawal] = useState<{name:string;email:string;orderReference:string;message:string} | null>(null);
  const law = laws[market];
  const pageTitle = page === "agb" ? "Allgemeine Geschäftsbedingungen" : page === "impressum" ? "Impressum" : page === "datenschutz" ? "Datenschutzerklärung" : market === "DE" ? "Widerrufsbelehrung" : "Rücktrittsbelehrung";
  const content = page === "widerruf" ? [] : sections[market][page];

  function prepareWithdrawal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setPendingWithdrawal({
      name: String(formData.get("name") ?? "").trim(),
      email: String(formData.get("email") ?? "").trim(),
      orderReference: String(formData.get("orderReference") ?? "").trim(),
      message: String(formData.get("message") ?? "").trim(),
    });
    setFormError("");
  }

  async function confirmWithdrawal() {
    if (!pendingWithdrawal) return;
    if (preview) {
      setPendingWithdrawal(null);
      setFormState("sent");
      return;
    }
    setFormState("sending");
    setFormError("");
    try {
      const response = await fetch(`/api/legal/withdrawal?market=${market}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendingWithdrawal),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) throw new Error(result.error || "Übermittlung fehlgeschlagen.");
      setFormState("sent");
      setPendingWithdrawal(null);
    } catch (error) {
      setFormState("error");
      setFormError(error instanceof Error ? error.message : "Bitte versuchen Sie es erneut oder senden Sie eine E-Mail.");
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F8FA] text-[#0A1F44]">
      <div className="mx-auto w-full max-w-4xl px-6 py-16 sm:py-20">
        <Link href={preview ? `/eu-preview?market=${market}` : "/"} className="text-sm font-semibold text-[#8A6A22] hover:underline">← Zurück zur Startseite</Link>
        <header className="mt-12">
          {preview && <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Testvorschau – Entwurf, keine Übermittlung von Erklärungen oder personenbezogenen Daten.</p>}
          <span className="inline-flex rounded-full bg-[#C9A95A]/15 px-4 py-2 text-sm font-semibold text-[#8A6A22]">{market === "DE" ? "Deutschland · Verbraucherinformationen" : "Österreich · Verbraucherinformationen"}</span>
          <h1 className="mt-6 text-4xl font-bold tracking-[-0.02em] sm:text-5xl">{pageTitle}</h1>
          <p className="mt-5 text-sm text-[#0A1F44]/60">{preview ? "Entwurf für Bestellungen über" : "Gültig für Bestellungen über"} {market === "DE" ? "elitecv.de" : "elitecv.at"} · Stand: 30. Dezember 2026</p>
        </header>

        {page === "widerruf" ? (
          <section className="mt-10 rounded-3xl border border-[#0A1F44]/10 bg-white p-7 shadow-sm sm:p-9">
            <div className="space-y-7 leading-8 text-[#0A1F44]/80">
              <div>
                <h2 className="text-xl font-bold text-[#0A1F44]">1. {market === "DE" ? "Widerrufsrecht" : "Rücktrittsrecht"}</h2>
                <p className="mt-3">{market === "DE" ? "Sie haben das Recht, binnen 14 Tagen ohne Angabe von Gründen diesen Fernabsatzvertrag zu widerrufen. Die Frist beträgt 14 Tage ab dem Tag des Vertragsabschlusses bei Dienstleistungen." : "Sie haben das Recht, binnen 14 Tagen ohne Angabe von Gründen von diesem Fernabsatzvertrag zurückzutreten. Die Frist beträgt 14 Tage ab dem Tag des Vertragsabschlusses bei Dienstleistungen."} Zur Fristwahrung genügt die rechtzeitige Absendung Ihrer Erklärung.</p>
                <p className="mt-3">Um Ihr Recht auszuüben, können Sie uns mittels einer eindeutigen Erklärung per Post an Klaudio Batinić, EliteCV, Schulgutstrasse 1, 8953 Dietikon, Schweiz, per E-Mail an {operator.email} oder über die untenstehende Online-Funktion informieren. Eine Begründung ist nicht erforderlich.</p>
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#0A1F44]">2. Vorzeitiger Beginn einer Dienstleistung</h2>
                <p className="mt-3">Wenn Sie ausdrücklich verlangen, dass EliteCV vor Ablauf der 14-tägigen Frist mit einer Dienstleistung beginnt, bleibt Ihr {market === "DE" ? "Widerrufsrecht" : "Rücktrittsrecht"} grundsätzlich bestehen, solange die Dienstleistung nicht vollständig erbracht ist. Im Fall eines {market === "DE" ? "Widerrufs" : "Rücktritts"} nach einem solchen ausdrücklichen Verlangen kann ein gesetzlich zulässiger anteiliger Wertersatz für bis dahin erbrachte Leistungen anfallen.</p>
                <p className="mt-3">Das {market === "DE" ? "Widerrufsrecht" : "Rücktrittsrecht"} erlischt bei entgeltlichen Dienstleistungen erst mit vollständiger Vertragserfüllung, wenn Sie zuvor ausdrücklich dem vorzeitigen Beginn zugestimmt und bestätigt haben, dass Sie den Verlust des Rechts bei vollständiger Erfüllung zur Kenntnis nehmen.</p>
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#0A1F44]">3. Digitale Produkte und Generator-Zugang</h2>
                <p className="mt-3">Bei digitalen Inhalten, die nicht auf einem körperlichen Datenträger bereitgestellt werden, kann das {market === "DE" ? "Widerrufsrecht" : "Rücktrittsrecht"} unter den gesetzlichen Voraussetzungen bereits mit Beginn der Bereitstellung erlöschen. Dafür sind insbesondere Ihre ausdrückliche vorherige Zustimmung zum Beginn vor Ablauf der Frist, Ihre ausdrückliche Bestätigung der Kenntnis vom Rechtsverlust und die gesetzlich vorgeschriebene Vertragsbestätigung erforderlich. Ein interaktiver Generator-Zugang führt nicht allein durch die Bereitstellung eines Zugangscodes automatisch zum Verlust Ihres Rechts.</p>
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#0A1F44]">4. Folgen des {market === "DE" ? "Widerrufs" : "Rücktritts"}</h2>
                <p className="mt-3">Im Fall eines wirksamen {market === "DE" ? "Widerrufs" : "Rücktritts"} erstatten wir die erhaltenen Zahlungen unverzüglich, spätestens binnen 14 Tagen ab Eingang Ihrer Erklärung. Wir nutzen grundsätzlich dasselbe Zahlungsmittel wie bei der ursprünglichen Zahlung. Eine andere Rückzahlungsart ist nur bei ausdrücklicher Vereinbarung zulässig und verursacht für Sie keine zusätzlichen Kosten. Haben Sie ausdrücklich den vorzeitigen Beginn einer Dienstleistung verlangt, kann für den bis zum Eingang Ihrer Erklärung erbrachten Teil ein gesetzlich vorgesehener anteiliger Betrag geschuldet sein. Gesetzliche Rechte bei mangelhaften oder nicht erbrachten Leistungen bleiben unberührt.</p>
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#0A1F44]">5. Mustererklärung</h2>
                <p className="mt-3">An: Klaudio Batinić, EliteCV, Schulgutstrasse 1, 8953 Dietikon, Schweiz, {operator.email}.</p>
                <p className="mt-2">{market === "DE" ? "Hiermit widerrufe ich den von mir abgeschlossenen Vertrag über folgende Dienstleistung:" : "Hiermit trete ich von dem von mir abgeschlossenen Vertrag über folgende Dienstleistung zurück:"} [Bestellung/Leistung]. Bestellt am: [Datum]. Name des Verbrauchers: [Name]. Anschrift des Verbrauchers: [Anschrift]. Datum: [Datum]. Unterschrift: [nur bei Erklärung auf Papier].</p>
              </div>
              <div className="border-t border-[#0A1F44]/10 pt-7">
                <h2 className="text-xl font-bold text-[#0A1F44]">6. {market === "DE" ? "Vertrag widerrufen" : "Vom Vertrag zurücktreten"}</h2>
                <p className="mt-3">{preview ? "Sie können den Ablauf mit vorausgefüllten Testangaben ausprobieren. Es wird keine Nachricht versendet." : "Sie können Ihre Erklärung auch über diese Funktion elektronisch übermitteln. Nach erfolgreicher Übermittlung erhalten Sie unverzüglich eine Eingangsbestätigung per E-Mail."}</p>
                <form onSubmit={prepareWithdrawal} className="mt-5 space-y-4">
                  <label className="block text-sm font-semibold">Vollständiger Name<input name="name" required maxLength={160} autoComplete={preview ? "off" : "name"} defaultValue={preview ? "Testperson EliteCV" : undefined} readOnly={preview} className="mt-1 w-full rounded-lg border border-[#0A1F44]/20 p-3 font-normal" /></label>
                  <label className="block text-sm font-semibold">E-Mail-Adresse<input name="email" required type="email" maxLength={254} autoComplete={preview ? "off" : "email"} defaultValue={preview ? "test@example.com" : undefined} readOnly={preview} className="mt-1 w-full rounded-lg border border-[#0A1F44]/20 p-3 font-normal" /></label>
                  <label className="block text-sm font-semibold">Bestellnummer oder andere Angaben zur Vertragsidentifizierung<input name="orderReference" required maxLength={100} defaultValue={preview ? "TEST-ELITECV-001" : undefined} readOnly={preview} className="mt-1 w-full rounded-lg border border-[#0A1F44]/20 p-3 font-normal" /></label>
                  <label className="block text-sm font-semibold">Zusätzliche Angaben (optional)<textarea name="message" maxLength={2000} rows={3} defaultValue={preview ? "Fiktive Testerklärung" : undefined} readOnly={preview} className="mt-1 w-full rounded-lg border border-[#0A1F44]/20 p-3 font-normal" /></label>
                  <button type="submit" disabled={Boolean(pendingWithdrawal) || formState === "sending"} className="rounded-xl bg-[#0A1F44] px-6 py-3 font-semibold text-white disabled:opacity-50">{market === "DE" ? "Weiter zur Widerrufsbestätigung" : "Weiter zur Rücktrittsbestätigung"}</button>
                  {pendingWithdrawal && <div className="rounded-xl border border-[#0A1F44]/15 bg-[#F7F8FA] p-4 text-sm"><p className="font-bold">Bitte bestätigen Sie Ihre Erklärung.</p><p className="mt-2">Vertrag: {pendingWithdrawal.orderReference}</p><p>Name: {pendingWithdrawal.name}</p><p>E-Mail für die Eingangsbestätigung: {pendingWithdrawal.email}</p><p className="mt-2">{preview ? "Nur Test: keine Erklärung wird übermittelt." : `Mit dem nächsten Schritt wird Ihre ${market === "DE" ? "Widerrufserklärung" : "Rücktrittserklärung"} verbindlich übermittelt.`}</p><button type="button" onClick={confirmWithdrawal} disabled={formState === "sending"} className="mt-4 rounded-xl bg-[#0A1F44] px-6 py-3 font-semibold text-white disabled:opacity-50">{formState === "sending" ? "Wird übermittelt …" : market === "DE" ? "Widerruf bestätigen" : "Rücktritt bestätigen"}</button><button type="button" disabled={formState === "sending"} onClick={() => { setPendingWithdrawal(null); setFormState("idle"); }} className="ml-3 underline">Angaben bearbeiten</button></div>}{formState === "sent" && <p role="status" className="text-sm text-emerald-700">{preview ? "Testablauf erfolgreich abgeschlossen. Es wurden keine Daten übertragen und keine E-Mails verschickt." : "Ihre Erklärung wurde übermittelt. Eine Eingangsbestätigung mit Inhalt sowie Eingangszeitpunkt wurde an Ihre E-Mail-Adresse gesendet."}</p>}
                  {formState === "error" && <p role="alert" className="text-sm text-red-700">{formError}</p>}
                </form>
              </div>
              <p className="text-sm text-[#0A1F44]/65">Gesetzliche Grundlage: {law.withdrawal}; {market === "DE" ? "elektronische Widerrufsfunktion: § 356a BGB; Dienstleistungen: § 356 Abs. 4 BGB; digitale Inhalte: § 356 Abs. 6 BGB" : "elektronische Rücktrittsfunktion: § 13a FAGG; Dienstleistungen und digitale Inhalte: § 18 Abs. 1 Z 1 und Z 11 FAGG"}.</p>
            </div>
          </section>
        ) : (
          <section className="mt-10 rounded-3xl border border-[#0A1F44]/10 bg-white p-7 shadow-sm sm:p-9">
            <div className="space-y-8 leading-8 text-[#0A1F44]/80">
              {content.map((section) => (
                <div key={section.title}>
                  <h2 className="text-xl font-bold text-[#0A1F44]">{section.title}</h2>
                  {section.paragraphs.map((paragraph, index) => <p key={index} className="mt-3">{paragraph}</p>)}
                </div>
              ))}
              {page === "impressum" && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Hinweis: Die Angaben zur EU-Datenschutzvertretung sowie allfällige Steuer-/Registerangaben müssen vor der Freischaltung des regulären EU-Angebots vervollständigt und geprüft werden.</p>}
              <p className="text-xs text-[#0A1F44]/50">Rechtsrahmen: {page === "agb" ? law.consumerLaw : page === "impressum" ? law.imprint : "Datenschutz-Grundverordnung (EU) 2016/679 (DSGVO)"}.</p>
            </div>
          </section>
        )}
        <nav className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm">
          <Link href={`/agb?market=${market}`} className="font-semibold text-[#8A6A22] hover:underline">AGB</Link>
          <Link href={`/impressum?market=${market}`} className="font-semibold text-[#8A6A22] hover:underline">Impressum</Link>
          <Link href={`/datenschutz?market=${market}`} className="font-semibold text-[#8A6A22] hover:underline">Datenschutz</Link>
          <Link href={`/widerrufsrecht?market=${market}`} className="font-semibold text-[#8A6A22] hover:underline">{market === "DE" ? "Vertrag widerrufen" : "Vom Vertrag zurücktreten"}</Link>
        </nav>
      </div>
    </main>
  );
}
