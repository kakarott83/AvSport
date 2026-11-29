# Go-Live-Checkliste AvoraSport

Stand: 18.11.2026, Rechtliches am 29.11.2026 aktualisiert (gegen die Live-Datenbank und die EAS-/Supabase-Konfiguration
geprüft, nicht geschätzt). 🔴 = blockiert den Release, 🟡 = sollte vorher
erledigt sein, ⚪ = empfohlen.

## 1. App-Code

- [x] Feedback-Button (schwebend) aus – `lib/feedback.ts` → `FEEDBACK_BUTTON_ENABLED = false`.
  „Profil → Feedback geben“ bleibt erhalten.
- [x] Debug-Button „Session prüfen“ aus dem Login entfernt (inkl. `debugSession`,
  Styles, i18n-Keys und dem `console.log` mit der E-Mail-Adresse).
- [x] E-Mail-Bestätigung per Code ist in `main` (Commit `0a2beab`).
- [x] Android-Berechtigungen ausgemistet – `READ_EXTERNAL_STORAGE`,
  `WRITE_EXTERNAL_STORAGE` und `RECORD_AUDIO` aus `android.permissions` entfernt
  **und** unter `android.blockedPermissions` gesperrt (sie werden sonst von Expo
  bzw. `expo-camera` wieder in den Manifest gemerged). `android.versionCode`
  entfernt (wird wegen `appVersionSource: remote` ignoriert).
- [x] **Konto löschen** in der App – `Profil → Konto löschen` mit zwei Rückfragen
  (`lib/account.ts`, Edge Function `delete-account`). Pflicht nach
  Apple-Review-Richtlinie 5.1.1(v); vorher gab es die Funktion gar nicht.
- [ ] 🟡 Nach dem Android-Build prüfen, dass die drei gesperrten Berechtigungen
  wirklich nicht im AAB stehen (`expo config --type introspect` zeigt den
  Plugin-Input, nicht das fertige Manifest).

## 2. Supabase (Projekt `assmvtdzjegddyqqaacx`)

- [x] Custom SMTP über Strato (`smtp.strato.de:465`).
- [x] Vorlage „Reset Password“ mit `{{ .Token }}`.
- [x] Fremdschlüssel für die Konto-Löschung umgestellt – Migration
  `20261118210000_user_data_cascade_delete.sql` (10 Tabellen standen auf
  `no action`, die Löschung wäre an einer Fremdschlüssel-Verletzung gescheitert).
- [x] Migration `20261115120000_workout_plans_training_method.sql` angewendet.
- [ ] 🔴 **Vorlage „Confirm signup“ mit `{{ .Token }}`** – Authentication → Email Templates.
- [ ] 🔴 **„Confirm email“ einschalten** – steht noch aus: `/auth/v1/settings` meldet
  `mailer_autoconfirm: true`, Bestätigungen sind also aus. Der Code dafür ist seit
  `0a2beab` ausgeliefert.
- [ ] 🔴 **Site URL korrigieren** – steht auf `http://localhost:3000`.
- [ ] 🔴 **Redirect-URLs prüfen** – `avorasport://auth-callback` muss erlaubt sein,
  Platzhalter raus (sicherheitsrelevant: OAuth-Code-Interception).
- [ ] 🔴 **Pro-Tarif** – die Organisation „Milan“ ist auf `free`: keine täglichen
  Backups, kein PITR, Pausierung nach einer Woche Inaktivität. Mit
  Gesundheitsdaten im Live-Betrieb der wichtigste offene Punkt.
- [ ] 🟡 **Leaked-Password-Protection** einschalten (Advisor meldet sie als aus).
- [ ] 🟡 **Testkonten und Testdaten löschen** (z. B. `av@test.de`, `av3@test.de`).
- [ ] 🟡 **KI-Kostendeckel prüfen** (`ai_limit_defaults`): `ai-proxy` lässt
  eingeloggte Nutzer eigene Prompts an Gemini schicken – begrenzt wird das nur
  durch Tages-, Monats- und Kostenlimit.

### Geprüft und in Ordnung (Sicherheit)

- RLS ist auf allen 26 Tabellen in `public` aktiv, die Policies sind
  besitzergebunden. Die 6 Tabellen ohne Policy (`admins`, `admin_audit_log`,
  `ai_limit_defaults`, `exercise_pictograms`, `feedback`, `user_limits`) sind damit
  für App-Clients vollständig gesperrt – Zugriff nur per `service_role`.
- Admin-Pfad vierfach abgesichert: Origin-Allowlist, JWT, Eintrag in
  `public.admins`, MFA-Pflicht. Alle 19 `admin_*`-RPCs sind `SECURITY DEFINER`
  mit festem `search_path` und für `anon`/`authenticated` **nicht** ausführbar.
- Kein `service_role`- und kein Gemini-Key im App-Bundle oder in der
  Admin-Website (dort nur der anon-Key). `.env` ist gitignored.
- `profiles`-Trigger `protect_premium_columns` aktiv; der RevenueCat-Webhook
  fällt ohne gesetztes Secret zu (401) statt offen zu stehen.
- Keine Analytics-/Tracking-SDKs, keine Push-Token, keine Foto-Speicherung.
- Daten in der EU (`eu-west-1`, Irland).

## 3. Edge Functions & Secrets

- [x] `ai-proxy` eingespielt und produktiv – `GEMINI_API_KEY` ist gesetzt
  (letzter erfolgreicher KI-Call laut `ai_logs`: 14.11.2026).
- [x] `delete-account` deployt (ACTIVE, `verify_jwt: true`). Die User-ID kommt
  ausschließlich aus dem JWT – fremde Konten sind nicht löschbar.
- [ ] 🔴 **Feedback-Mail testen** – `SMTP_USER` / `SMTP_PASS` sind gesetzt; einmal
  Feedback senden und prüfen, dass die Mail bei `support@milan-muc.de` ankommt
  (`feedback.emailed = true`).
- [ ] 🔴 **RevenueCat-Webhook** – Secret `REVENUECAT_WEBHOOK_AUTH` setzen und in
  RevenueCat denselben Authorization-Header eintragen; Testkauf muss
  `profiles.is_premium` setzen.
- [ ] 🟡 **Konto-Löschung auf einem echten Gerät testen** (Wegwerf-Konto anlegen,
  löschen, danach Login-Versuch). Ein Probelauf gegen die Live-DB war mir nicht
  möglich; strukturell ist die Löschung abgesichert (alle Fremdschlüssel auf
  `cascade` bzw. `set null`, kein DELETE-Trigger).

## 4. Build-Konfiguration

- [ ] 🔴 **EAS-Umgebung `production` befüllen** – am 18.11.2026 noch **leer**
  (`eas env:list --environment production` → „No variables found“). Ein
  Android-Store-Build hätte keine Supabase-Verbindung. Als Secret anlegen:
  `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`,
  `EXPO_PUBLIC_USDA_API_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`.
  (`EXPO_PUBLIC_GEMINI_API_KEY` wird nicht mehr gebraucht – im Code gibt es keine
  Referenz mehr – und kann aus `.env` und EAS raus.)
- [ ] 🔴 **RevenueCat-Produktiv-Keys** – in `.env` stehen noch `test_`-Keys.
  iOS `appl_…` als GitHub-Secret, Android `goog_…` in EAS `production`.
- [ ] 🟡 **USDA-API-Key** – läuft noch mit `DEMO_KEY`. Kostenlos:
  https://api.data.gov/signup
- [ ] 🟡 **Android als AAB bauen** – Profil `production` (nicht `preview`, das
  erzeugt eine APK). `eas.json` hat keine Android-Submit-Config, der AAB wird
  manuell in die Play Console geladen.
- [ ] ⚪ **Gemini-Budget-Alarm** in Google Cloud setzen.

## 5. Rechtliches

Stand 29.11.2026 — Anbieter: Michael Lange (Einzelunternehmer, Kleinunternehmer
§ 19 UStG, keine USt-ID), Pfeivestlstraße 5, 81243 München, support@milan-muc.de.
Aufsicht: BayLDA. Mindestalter 16. Kein Datenschutzbeauftragter zum Start.

- [x] **Impressum** ausgefüllt (App + Web), inkl. Hinweis zur
  Verbraucherstreitbeilegung; zweiter Kontaktweg = Feedback-Formular in der App.
- [x] **Datenschutzerklärung** ergänzt: Smartwatch (Garmin, Apple Watch/Wear OS als
  Beta, Zugangsschlüssel nur als Hash), Strato auch für Auth-Mails, Garmin/Apple/
  Google als Empfänger, BayLDA als Aufsichtsbehörde.
- [x] **Nutzungsbedingungen**: Beta-Funktionen, anwendbares Recht; Abo-Abschnitt
  verweist auf Apple-Standard-EULA bzw. Google-Play-Bedingungen.
- [x] **Öffentlich** (Store-URLs), erzeugt aus `legal.ts` mit
  `node scripts/build-legal-pages.js`, hochgeladen mit `scripts/deploy-legal.sh`:
  - https://milan-muc.de/avorasport/impressum.html
  - https://milan-muc.de/avorasport/datenschutz.html
  - https://milan-muc.de/avorasport/nutzungsbedingungen.html
- [ ] 🟡 **Anwaltliche Prüfung** von Datenschutz und Nutzungsbedingungen.
- [ ] 🟡 **Datenschutzbeauftragter**: Art. 37 Abs. 1 lit. c DSGVO (umfangreiche
  Verarbeitung von Gesundheitsdaten als Kerntätigkeit) — ab wachsender Nutzerzahl
  bzw. beim Anwalts-Check klären.
- [ ] ⚪ Garmin-App im Connect IQ Store: dort ebenfalls die Datenschutz-URL angeben.

## 6. Apple App Store

- [ ] 🔴 **App-Datenschutz-Angaben** (App Store Connect → App Privacy): Gesundheit,
  Fitness, Kontaktdaten (E-Mail), Kaufhistorie, Nutzungsdaten.
- [ ] 🔴 **HealthKit-Angaben** – Store-Beschreibung muss Apple Health erwähnen;
  Datenschutz-URL ist Pflicht.
- [ ] 🔴 **In-App-Abos** (Monat/Jahr) angelegt, Preise gesetzt, mit der App zur
  Prüfung eingereicht; Abo-Gruppe in RevenueCat verknüpft.
- [ ] 🟡 Periodendaten aus Apple Health auf echtem Gerät testen.
- [ ] 🟡 Sign in with Apple auf echtem Gerät testen.
- [ ] ⚪ Screenshots, Beschreibung (DE + EN), Altersfreigabe (16+ laut
  Datenschutzerklärung), Support-URL, Demo-Konto für die Review.

## 7. Google Play

- [ ] 🔴 **Health-Connect-Erklärung** für `READ_STEPS`,
  `READ_ACTIVE_CALORIES_BURNED`, `READ_MENSTRUATION`, `READ_OVULATION_TEST` –
  mit Begründung je Datentyp. Erfahrungsgemäß der langsamste Schritt.
- [ ] 🔴 **Datensicherheit-Formular** (Data safety) ausfüllen.
- [ ] 🔴 **Abos** in der Play Console angelegt und in RevenueCat verknüpft.
- [ ] 🔴 **Google-Login** – OAuth-Client (Web) mit Redirect
  `https://assmvtdzjegddyqqaacx.supabase.co/auth/v1/callback`; Provider ist in
  Supabase aktiv (`/auth/v1/settings`: `google: true`, `apple: true`).
- [ ] 🟡 Health-Connect-Import der Periode auf echtem Gerät testen.

## 8. Abschließender Test (echte Geräte, Store-Build)

- [ ] Registrierung → Bestätigungscode → Onboarding
- [ ] Passwort vergessen → Code → neues Passwort
- [ ] Google- und Apple-Login
- [ ] Foto-Scanner, Beschreibung, „Tag erfassen“
- [ ] Kalender mit Periode, Prognose, fruchtbaren Tagen; Health-Import
- [ ] KI-Limit erreichen → Paywall → Testkauf → Premium aktiv → Wiederherstellen
- [ ] Erinnerungen (Wasser, Zyklus, Mahlzeit) kommen an
- [ ] Sprache Deutsch/Englisch umschalten
- [ ] **Konto löschen** → Login mit den alten Daten schlägt fehl
