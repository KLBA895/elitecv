# EliteCV – Vorbereitung des späteren Datenmodells (Entwurf, keine Migration)

Stand: lokale Vorschau. **Keine echte Datenbank verbunden.** Dieses Dokument ist
eine interne Planung und führt keine SQL-Befehle aus. Bestehende Schweizer
Produktivtabellen (unter anderem `cv_access_codes`) bleiben unverändert.

## Zielarchitektur

- Eine Anwendung für CH, DE und AT; Preise und Währungen werden serverseitig
  bestimmt. Keine Summierung von CHF und EUR.
- Zentrale Administration; Authentifizierung und Autorisierung zukünftig über
  eine etablierte Auth-Lösung, z. B. Supabase Auth in einem **separaten Testprojekt**.
- Die aktuelle lokale Testanmeldung ist nicht zur produktiven Nutzung geeignet
  und darf keine echten Daten freischalten. Sie prüft einen zufällig generierten
  Testschlüssel und eine zeitlich begrenzte signierte Sitzung; Abmeldung löscht
  nur das Browser-Cookie. Eine kopierte Sitzung kann bis zum Ablauf gültig bleiben.
- Keine Live-Schlüssel übernehmen, keine echten Personendaten in die Testdatenbank
  importieren. Vor der Migration getrennte Umgebung, Zugangskontrolle,
  Verschlüsselung/HTTPS, Widerruf, Datensicherheit und vollständige Tests prüfen.

## Logische Entitäten (Entwurf)

| Entität | Kernfelder / Beziehungen |
| --- | --- |
| admin_members | Auth-Benutzer-ID, Rolle, aktiv; Rollen serverseitig verwaltet |
| companies | UUID, Name, Markt, Branche, Status |
| search_mandates | UUID, company_id, Zielposition, Arbeitsmarkt, Kontext, Status |
| mandate_skills | mandate_id, skill_key; eindeutige Kombination |
| candidate_profiles | UUID, berufsbezogene Profildaten, Herkunft und Berechtigungsnachweis der Daten; keine abgeleiteten sensiblen Merkmale |
| candidate_skills | candidate_id, skill_key, Tätigkeitsbeispiel, Quellen-/Bestätigungsstatus |
| mandate_candidates | UUID, mandate_id, candidate_id, manuell gepflegter Prozessstatus; eindeutige Kombination |
| candidate_notes | UUID, mandate_candidate_id, fachliche Notiz, Autor, Zeitstempel |
| candidate_permissions | UUID, mandate_candidate_id, Umfang der Freigabe, Zeitpunkt, Widerruf, privater Nachweis; getrennt von Teststatus |
| candidate_events | UUID, mandate_candidate_id, Ereignisart, vorheriger/neuer Status, handelnde berechtigte Person, Zeitstempel |
| service_orders | UUID, Markt, Währung, Produkt, Preisversion, Betrag in kleinster Währungseinheit, Status, Kundenzuordnung |
| order_items | order_id, Produkt-/Zusatzleistungs-Schlüssel, Menge, Preis-Snapshot |
| payment_events | order_id, Provider, unveränderliche Ereignis-ID, Status, Währung, Betrag, Zeitstempel; idempotente Verarbeitung |
| order_documents | order_id, private Objekt-ID, Dateityp, Status, Aufbewahrungs-/Löschdatum |

Primär- und Fremdschlüssel, eindeutige Beziehungen, zulässige Statusübergänge,
positive Beträge, serverseitige Preisprüfung und transaktionale Änderungen
werden bei der Umsetzung konkretisiert. Für reale Kandidatenakten sind
zweckbezogene Berechtigungen, nachvollziehbare Freigaben, Aufbewahrung,
Widerruf und Löschung separat zu planen. Keine automatische Rangliste,
Einstellungsempfehlung oder Ablehnung.

## Reihenfolge der späteren Umsetzung

1. Separates Supabase-Testprojekt und Auth einrichten (kein Zugriff auf Live-Daten).
2. Auth-Mitgliedschaft und Rollen festlegen, MFA, sichere Sitzung und Logout prüfen.
3. Migrationen zunächst nur im Testprojekt; RLS und Storage-Policy für jede Tabelle
   / jeden Bucket, Standard verweigern; serverseitige Berechtigungsprüfung.
4. Synthetische Testdaten, negative Berechtigungstests und Transaktionstests.
5. Lokale Vorschau schrittweise auf Test-Datenzugriff umstellen.
6. Datenmigration, rechtliche und sicherheitstechnische Prüfung sowie
   produktive Freigabe erst nach separater Entscheidung.

Keine Produktivfreigabe durch dieses Dokument.
