# Admin-Panel – Änderungsprotokoll

Versionsschema `MAJOR.MINOR.PATCH`: neue Funktion → MINOR, Fehlerbehebung →
PATCH, grundlegender Umbau → MAJOR. Die aktuelle Version steht in `VERSION`.
Ausgeliefert wird mit `scripts/deploy-admin.sh` (setzt den Git-Tag
`admin-v<Version>` und blendet Version + Commit im Panel ein).

## 1.9.0 – 2026-11-29
- Neuer Tab „Finanzen“: Einnahmen (netto, aus RevenueCat), KI-Kosten nach
  Zahler (Gratis, Friends, Bonus, Premium, Pakete), Fixkosten, Ergebnis pro
  Monat, Prognose, teuerste Nutzer, Einladungen.
- Kostenbremse einstellbar: Gratis-Budget pro Monat, optionale harte
  Obergrenze, Warnschwelle; Einstellungen für „Freunde werben Freunde“.
- Nutzer-Detail: Friends-Stufe vergeben/entziehen, Guthaben gutschreiben,
  Zahler je Anfrage, Einladung.
- Standard-Limits: dritte Stufe „Friends“.

## 1.8.0 – 2026-11-28
- Dashboard → „Nutzung der Funktionen“: neue Kachel „Smartwatches“ mit der
  Verteilung der Uhren-Marken aus Profil → Smartwatch (`profiles.watch_brand`,
  Migration `20261128120000_profiles_watch_brand.sql`).

## 1.7.1 – 2026-11-02
- KI-Nutzung: neue Funktion „KI-Speiseplan“ (Tab „Speiseplan“ in der App)
  wird mit Namen statt als Kürzel `meal_plan` angezeigt.

## 1.7.0 – 2026-11-02
- Neuer Bereich „Tipps“: Tipps des Tages für die App anlegen, bearbeiten,
  aktivieren/deaktivieren und löschen; DE/EN, Zielgruppe (Ziel, Geschlecht),
  Aktions-Button, fester Tag und Live-Vorschau im App-Stil.
- Statistik je Tipp: gezeigt, geöffnet, 👍, „Nicht relevant“, gemerkt.
- Tipp-Änderungen erscheinen im Protokoll.

## 1.6.0 – 2026-10-19
- Dashboard farbig: jeder KPI-Bereich mit eigener Akzentfarbe (Übersicht cyan,
  Wachstum grün, Funktionen blau, Kosten gold, Qualität violett).
- Werte farbig eingestuft: gut grün, Achtung orange, kritisch rot
  (Onboarding, Stickiness, Retention, KI-Fehlerquote, Nährwert-Datenbank, Feedback).

## 1.5.4 – 2026-10-19
- Cache-Busting: `index.html` bindet CSS/JS mit `?v=<commit>` ein, damit
  Browser nach jeder Auslieferung die neuen Dateien laden.

## 1.5.3 – 2026-10-19
- `style.css` wird nicht mehr im Browser zwischengespeichert (Design-Änderungen
  kamen sonst erst verspätet an).

## 1.5.2 – 2026-10-19
- Versehentlich ohne Änderung ausgeliefert (siehe 1.5.3).

## 1.5.1 – 2026-10-19
- Versionsanzeige als farbiges Abzeichen (Cyan; lokale dev-Fassung orange).

## 1.5.0 – 2026-10-19
- Versionierung: Version, Commit und Auslieferungsdatum im Kopf des Panels und
  auf der Login-Seite; Deploy-Skript mit Live-Prüfung und Git-Tag; Rückrollen
  auf jede frühere Version per `--ref admin-vX.Y.Z`.

## 1.4.0 – 2026-10-19 (`be7e75b`)
- Dashboard: KPI-Übersicht in vier Bereichen – Wachstum & Bindung, Nutzung der
  Funktionen, Monetarisierung & Kosten (inkl. MRR aus `config.js`-Preisen),
  Qualität & Betrieb.

## 1.3.0 – 2026-10-19 (`3583c05`)
- Dashboard ist Startseite und erster Reiter; KPI-Kacheln (Nutzer, Aktive,
  Premium, Kosten, KI-Anfragen/-Fehler, Aktivität, Piktogramme, Feedback);
  Aktualisieren-Button.

## 1.2.0 – 2026-10-18 (`921dfa1`)
- Hosting bei Strato unter `milan-muc.de/avadmin`; HSTS ohne
  `includeSubDomains`.

## 1.1.0 – 2026-10-17 (`6114703`)
- Nutzer & Limits (KI-Verbrauch, eigene Limits, Sperren, Premium),
  Standard-Limits, Protokoll, Zwei-Faktor-Login.

## 1.0.0
- Erstes Admin-Panel: Dashboard-Tabellen und Feedback.
