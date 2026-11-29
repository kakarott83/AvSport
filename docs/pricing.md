# Preismodell, Kostenbremse und Einladungen

Stand: 29.11.2026

## Modell

| Stufe | KI-Aktionen | Kosten für dich |
|---|---|---|
| Gratis | 10 pro Kalendermonat, ein gemeinsamer Topf | unbezahlt, zählt ins Gratis-Budget |
| Friends (Familie & Freunde) | 50 pro Monat, nur per Admin-Panel vergeben | unbezahlt, zählt ins Gratis-Budget |
| Premium | 4,99 €/Monat · 39,99 €/Jahr; 50 Analysen/Tag, 4 Trainings- und 4 Speisepläne/Monat, Kostenlimit 10 $/Monat | bezahlt |
| Pakete | 20 Analysen 1,99 € · 1 Trainingsplan 1,99 € · 1 Speiseplan 1,99 € | bezahlt |
| Einladungs-Bonus | 5 für den Eingeladenen, 10 für den Werber (nach erster KI-Aktion), max. 10 Einladungen | unbezahlt, zählt ins Gratis-Budget |

„KI-Aktion“ = Essensanalyse (Foto/Text, inkl. Nährwert-Schätzung), KI-Trainingsplan,
KI-Speiseplan. Übungs-Details und „Mahlzeit tauschen“ zählen **nicht** in den Topf,
wohl aber in die Kosten. Reihenfolge des Verbrauchs: Gratis-Topf → gekauftes
Guthaben der Funktion → Bonus-Guthaben.

Keine fremde Werbung. Gratis-Nutzer sehen ab Tag 30 einen eigenen, dezenten
Premium-Hinweis auf dem Dashboard („Später“ = 14 Tage Ruhe). Geplant als Update:
freiwillige Video-Werbung gegen +1 KI-Aktion (AdMob, mit DSGVO-Einwilligung und
serverseitiger Bestätigung).

## Kostenbremse (Admin-Panel → Finanzen)

- **Gratis-Budget** (Standard 20 $/Monat): Summe der KI-Kosten von Gratis,
  Friends und Bonus. Ist es erreicht, pausiert nur die unbezahlte Nutzung
  (`service_budget`, die App zeigt die Paywall). Premium und Pakete laufen weiter.
- **Harte Obergrenze** (Standard aus): stoppt alle KI-Anfragen (`global_budget`).
- Zusätzlich gilt pro Nutzer das Kostenlimit der Stufe (Standard-Limits).
- Die Übersicht zeigt pro Monat Einnahmen netto, KI-Kosten nach Zahler,
  Fixkosten und das Ergebnis.

Typische Kosten (Gemini 2.5 Flash, Stand 11/2026): Analyse ≈ 0,05 ct,
Trainingsplan ≈ 0,5 ct, Speiseplan ≈ 1 ct, Übungs-Details ≈ 1,4 ct.

## Technik

- Migrationen `20261129200000_pricing_credits_friends.sql`,
  `20261129210000_finance_referrals.sql`, `20261129220000_admin_user_usage_tier.sql`.
- `ai_quota_status()` entscheidet über erlaubt/abgelehnt und liefert `paid_by`,
  `use_credit`, `credit_group`. `ai-proxy` loggt `paid_by` und bucht Guthaben ab.
- `revenuecat-webhook`: Einnahmen → `revenue_events` (Sandbox getrennt),
  Pakete → `ai_grant_credits` (idempotent über `transaction_id`, Erstattung zieht
  ab). Pakete ändern nie den Premium-Status.
- Einladungen: `my_referral_code()`, `redeem_referral_code()`, Trigger
  `ai_logs_referral_reward`.
- App: `components/AiQuotaCard.tsx`, `app/(app)/invite.tsx`, Paywall mit Paketen,
  `components/PremiumHintCard.tsx`.

## Angelegte Produkte

| Store | Produkt | ID |
|---|---|---|
| Apple | Abo Monat (Gruppe „AvoraSport Premium“, ID 22638388) | `AvoraPremiumMonthly` |
| Apple | Abo Jahr | `AvoraPremiumYearly` |
| Apple | Pakete (Verbrauchsartikel) | `avora_scans_20`, `avora_training_plan`, `avora_meal_plan` |

## Einrichtung (offen, durch dich)

1. **App Store Connect** → App → *In-App-Käufe* → drei **Verbrauchsartikel**
   (Consumable) anlegen:
   `avora_scans_20` (1,99 €), `avora_training_plan` (1,99 €),
   `avora_meal_plan` (1,99 €). Jeweils Name, Beschreibung, Screenshot für die
   Prüfung, Preis; mit dem nächsten Build zur Prüfung einreichen.
   Abos `monthly`/`yearly` auf 4,99 € bzw. 39,99 € setzen.
2. **Google Play Console** → *Monetarisieren* → *In-App-Produkte* → dieselben drei
   IDs als **verwaltete Produkte**, Preise wie oben; Abos entsprechend.
3. **RevenueCat** → *Products*: die drei IDs für iOS und Android importieren
   (kein Entitlement zuordnen!). Die Abos bleiben am Entitlement `premium`.
4. **RevenueCat** → *Integrations → Webhooks*: URL
   `https://assmvtdzjegddyqqaacx.supabase.co/functions/v1/revenuecat-webhook`,
   Authorization = Secret `REVENUECAT_WEBHOOK_AUTH`; „Sandbox-Events senden“ an.
5. Echte RevenueCat-Keys (nicht `test_`) in die EAS-Umgebung *production*.
6. Admin-Panel → Finanzen: Fixkosten und Budgets prüfen.
7. Nach dem Release die Rechtstexte hochladen:
   `node scripts/build-legal-pages.js && scripts/deploy-legal.sh`.
