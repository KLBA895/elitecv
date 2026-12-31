# EliteCV DE / AT – Freigabeprotokoll (31.12.2026)

**Status: neue Bestellstrecke im Testmodus. Kein Produktions-Release.** Schweizer Anbieter: Klaudio Batinić, EliteCV. Keine Niederlassung in DE/AT behaupten. Bestehende CH- und DE/AT-Bestellmöglichkeiten nicht ersetzen.

## Technische Nachweise
- [x] 31.12.2026: Öffentliche Domains `www.elitecv.de` und `www.elitecv.at` im Browser geprüft: CV-Angebotsgruppe wählen, CV Professional (219 EUR) auswählen, gewähltes Paket und unverbindliche Anfrage werden angezeigt. Anfrage-Link führt auf ein sichtbares Kontaktformular und `mailto:info@elitecv.ch`; kein Formular abgeschickt, kein Versandnachweis. Online-Zahlung ist wie vorgesehen nicht freigeschaltet. Neue DE-/AT-Vorschau aus Build `dpl_Ex5BF8PWtZA1FTSESnqs1L8A8qrW` für beide Märkte HTTP 200.
- [x] Vercel-Preview erfolgreich für Commit 1f0b699 (Vertragskopie); DE/AT-Vorschau, DE-AGB, AT-Rücktrittsbelehrung HTTP 200; Release-Status `test`.
- [x] 19 Offline-Regressionstests (Preise, Einwilligungen, Verifikation, E-Mail-Wiederholungen, Vertragsanlage). Datenbank und Versand in diesen Tests simuliert.
- [x] SMTP-Smoke-Test: Vercel-Preview `dpl_CeGgDyVcwzuvcGQ6F1Qw8bDnG2mV`, Commit `9aec5d0`: tatsächlicher SMTP-Server hat die interne Nachricht mit zwei fiktiven Vertragsanlagen an info@elitecv.ch angenommen. Keine echte Bestellung, keine Zahlung.
- [ ] Tatsächlicher Postfacheingang prüfen (Outlook-Suche lieferte noch keinen Treffer; Annahme durch SMTP ist kein Nachweis der Zustellung im Posteingang).
- [x] Isolierte PostgreSQL-Integration (`tests/eu-postgres-integration.mjs`, Vercel-Build `dpl_E2nTNjujrARC91d967fb4efYk6q7`, Commit `22d0319`): acht echte Migrationen, private Bucket-Definition und Rollenrechte, DE-Generator/AT-Dienstleistung, Auftragsanlage, lokal signiertes Stripe-Fixture, Falschbeträge/Falschland, einmalige Verbuchung, Vertragsanlage, Zugangsberechtigung sowie Mail-Wiederholung bestanden. Zusätzlich 19/19 Regressionstests. Auth/Storage-Grundtabellen und bestehende Zugangscode-Tabelle sind lokale Fixtures; PostgREST, Supabase Storage, tatsächliche Stripe-Webhooks und Mailtransport sind hier nicht Ende-zu-Ende geprüft. Keine externen Datenbank-Schreibvorgänge, keine echte Zahlung.
- [x] Upload-Validierung: Preview `dpl_7YmKFDJ67ikcPqTC9CcyySDhjs7w` READY. Dateigrösse, erlaubte Dateitypen, Signatur-Screening sowie eindeutige, aktive Dokumentmetadaten pro Upload-Slot geprüft; 22/22 Offline-Tests. Signatur-Screening ist kein Virenscan.
- [x] Sandbox-Sitzungsprüfung: Commit `32e9e079`, Preview `dpl_4XzGbAC1BpcSnkr9MctaH5NokG2x` READY, 23/23 lokale Offline-Tests. Die zwei vorhandenen, tatsächlich bezahlten Stripe-Test-Sitzungen wurden am 30.12.2026 per Stripe-API ausschliesslich lesend geprüft und ihre bereinigten Sitzungsdaten durch die neue Validierungsfunktion getestet. DE: 289 EUR Premium + 49 EUR zweisprachiges Schreiben = 338 EUR. AT: 219 EUR Professional + 2 × 35 EUR Zeugnisanalyse = 289 EUR. Positionssummen stimmen; falsches Land, falscher Betrag und Live-Modus werden abgewiesen. Testzahlungen ohne echtes Geld; kein Nachweis einer steuerlich korrekten Live-Abrechnung.
- [x] Teststrategie des Inhabers: ohne Docker und ohne kostenpflichtige zusätzliche Supabase-Umgebung. PGlite ausschliesslich im isolierten Test; produktive Datenbank unverändert.
- [x] 31.12.2026: EU-Webhook-Handler validiert signierte Zahlungsereignisse vor Datenbank-/Mail-Effekten. Commit `c9ac7a8`; regulärer Preview `dpl_4wD2hGTSNDcEZKH4YjGULhAADvye` READY. Separater Preview-Test `dpl_GrBsAjZvDGXiPsAn9TsNfiMacky4`: 24/24 Regressionstests und PGlite-Integration bestanden, acht echte SQL-Migrationen, DE-Generator und AT-Dienstleistung, Signatur-Fixtures, Betrags-/Marktprüfung, idempotente Zahlungsverbuchung, E-Mail-Wiederholung und Zugangscode. Kein externer Schreibzugriff, keine Zahlung und kein echter Mailversand. CH- und Legacy-Webhook-Zweig unverändert.
- [x] 31.12.2026: EU-Dokumenten-HTTP-Handler (`src/lib/eu-documents-handler.ts`) mit simuliertem PostgREST-/Storage-Adapter getestet; Commit `67620b2`, Preview `dpl_BxRUjsYMugQGSe7W6Coeukk7DZY7` READY. 26/26 Offline-Tests bestanden. Token-Hash, Ablaufdatum, Widerrufsstatus, Bestell-ID, Markt, Zahlungs-/Entwurfsstatus, Reservierungsanzahl und Speicherpfad geprüft. Fremde Bestellungen und Speicherpfade werden vor Speicheroperationen abgewiesen. Ungültige Dateien, fremde URL-Origin und wiederholte Bestätigung getestet.
- [x] Tatsächliche Supabase-Konfiguration lesend geprüft: Bucket `elitecv-order-documents` privat; RLS auf `storage.objects`, `order_documents`, `order_access_tokens`, `eu_live_upload_intents` und `eu_live_order_details` aktiviert. Keine Storage-Policies gefunden; kein öffentlicher Bucket. Keine Kundendaten gelesen oder verändert.
- [x] 31.12.2026: EU-Dateigrösse vor Download anhand der Storage-Objektmetadaten prüfen; fehlende/zu grosse Objekte ablehnen, unerreichbaren Storage nicht als Erfolg behandeln, tatsächliche Blob-Grösse erneut prüfen. Alle bestätigten EU-Dokumente vor Checkout nochmals gegen Reservierungsgrösse und tatsächlichen Storage-Bestand validieren. Commit `3f2ddaf`, Vercel-Preview `dpl_Ex5BF8PWtZA1FTSESnqs1L8A8qrW` READY, 28/28 automatisierte Offline-Regressionstests bestanden (Storage-Adapter simuliert). CH-Pfade unverändert.
- [ ] Gemeinsamer CH-/EU-Bucket hat derzeit keine eigene Grössen- oder MIME-Beschränkung. Geeignete Bucket-Limits und echten privaten Storage mit isolierten Testdaten prüfen; keine ungeprüfte Änderung am gemeinsam genutzten Produktions-Bucket. Dateisignaturen allein sind kein Virenschutz.
- [ ] Vollständiger HTTP-/Storage-Integrationstest: tatsächlicher Stripe-Testwebhook, PostgREST und private Storage-Upload/Download-Berechtigungen mit isolierten Testdaten, Zustellung im Postfach, Widerruf/Rücktritt und Rückerstattung. Keine Docker- oder kostenpflichtige Branch-Infrastruktur ohne Zustimmung; Tests nicht als bestanden markieren, solange nur isolierte SQL-Fixtures existieren.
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
