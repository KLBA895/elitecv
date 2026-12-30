# EliteCV DE / AT – Freigabeprotokoll (30.12.2026)

**Status: neue Bestellstrecke im Testmodus. Kein Produktions-Release.** Schweizer Anbieter: Klaudio Batinić, EliteCV. Keine Niederlassung in DE/AT behaupten. Bestehende CH- und DE/AT-Bestellmöglichkeiten nicht ersetzen.

## Technische Nachweise
- [x] Vercel-Preview erfolgreich für Commit 1f0b699 (Vertragskopie); DE/AT-Vorschau, DE-AGB, AT-Rücktrittsbelehrung HTTP 200; Release-Status `test`.
- [x] 19 Offline-Regressionstests (Preise, Einwilligungen, Verifikation, E-Mail-Wiederholungen, Vertragsanlage). Datenbank und Versand in diesen Tests simuliert.
- [x] SMTP-Smoke-Test: Vercel-Preview `dpl_CeGgDyVcwzuvcGQ6F1Qw8bDnG2mV`, Commit `9aec5d0`: tatsächlicher SMTP-Server hat die interne Nachricht mit zwei fiktiven Vertragsanlagen an info@elitecv.ch angenommen. Keine echte Bestellung, keine Zahlung.
- [ ] Tatsächlicher Postfacheingang prüfen (Outlook-Suche lieferte noch keinen Treffer; Annahme durch SMTP ist kein Nachweis der Zustellung im Posteingang).
- [ ] Durchgängiger Test mit isolierter Test-Datenbank und Test-Mailbox: Webhook, Order-Persistenz, Upload-Permissions, Vertragsstand, Zugangscode, Wiederholungen, fehlende Mail, Widerruf/Rücktritt und Rückerstattung.
- [ ] Produktbeschreibungen, konkrete Lieferfristen, vollständige Verbraucherinformationen und englische Vertragskopie überprüfen; Generator-Laufzeit und digitale Dienstleistung ausdrücklich abgrenzen.
- [ ] Bestellungen ohne vorzeitigen Leistungsbeginn ermöglichen oder rechtlich belastbare alternative Abwicklung bestätigen.
- [ ] Datenspeicherung, Löschfristen, Verantwortlichkeiten, Auftragsverarbeiter, Drittlandtransfers, Datenschutztexte und tatsächliche Cookie-/Tracking-Konfiguration dokumentieren und überprüfen.
- [ ] Bestehende Legacy-Pfade separat rechtlich prüfen; Schutz der bestehenden Wege bedeutet keine Bestätigung ihrer Rechtskonformität.

## Anbieter / DSGVO
- [ ] Anbietername, geschäftliche Zustellanschrift, Kontakt und allfällige Register-/Steuernummern anhand bestätigter Unterlagen vervollständigen.
- [ ] Art. 3 Abs. 2 und 27 DSGVO prüfen: ein auf EU-Kunden ausgerichtetes regelmässiges Angebot dürfte grundsätzlich eine EU-Vertretung erfordern. Ausnahme nicht allein aus geringer Kundenzahl ableiten. Schriftliche Beauftragung einer geeigneten natürlichen oder juristischen Person in einem betroffenen Mitgliedstaat, tatsächliche Erreichbarkeit und Verantwortlichkeiten klären. Keine Privatadresse ohne Zustimmung verwenden.
- [ ] Falls erforderlich: bestätigte EU-Vertretung in Datenschutzerklärung veröffentlichen (keine fingierten Angaben).

## Steuerliche Einordnung
- [ ] Treuhänder/Steuerfachperson: persönliche CV-Erstellung, Interviewvorbereitung und Analyse (menschlicher Anteil) getrennt vom weitgehend automatisierten Generator und gemischten Paketen klassifizieren.
- [ ] Für elektronisch erbrachte B2C-Leistungen: Kundenland, Besteuerung am Kundenort, gegebenenfalls Nicht-EU-OSS (eine Registrierung, Meldungen für die betroffenen Länder) sowie anzuwendende Steuer- und Aufbewahrungsregeln bestimmen. Die EU-interne EUR 10'000-Schwelle nicht pauschal auf einen ausschliesslich in CH ansässigen Anbieter anwenden.
- [ ] Preismodell (Brutto/Netto), Rechnungsangaben, Steuerberechnung, Nachweis Kundenland und Abrechnungslogik mit bestätigter Einordnung umsetzen. DE/AT-Host allein ist kein steuerlicher Wohnsitznachweis. Keine automatische Steuerregistrierung und keine erfundene UID.
- [ ] Schweizer MWST-Behandlung und allfällige Registrierung separat prüfen.

## Freigabe
Erst nach belegter Erledigung und ausdrücklicher Freigabe des Inhabers: kontrollierter Merge, Migrationen in geeigneter Reihenfolge, Produktionstest, Rückfallplan. `ELITECV_EU_LEGAL_READY` und `ELITECV_EU_CHECKOUT_MODE` bis dahin nicht auf Live-Freigabe setzen. Stripe-Testschlüssel nicht mit Live-Schlüsseln vermischen.

## Amtliche Grundlagen
- DSGVO Art. 3, 27: https://eur-lex.europa.eu/eli/reg/2016/679/oj
- EU-Durchführungsverordnung 282/2011, Art. 7: https://eur-lex.europa.eu/eli/reg/2011/282/oj
- EU-Kommission, Leistungsort: https://taxation-customs.ec.europa.eu/taxation/vat/vat-directive/place-taxation_en
- Nicht-EU-OSS: https://vat-one-stop-shop.ec.europa.eu/one-stop-shop/register-oss_en
- Vertragsbestätigung DE: https://www.gesetze-im-internet.de/bgb/__312f.html
- Vertragsbestätigung AT: https://ris.bka.gv.at/Dokumente/Bundesnormen/NOR40245431/NOR40245431.html

Dieses Protokoll ist ein Arbeits- und Freigabestand, keine abschliessende steuerliche oder rechtliche Beurteilung.
