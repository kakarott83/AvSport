# Garmin-App (Connect IQ)

Widget mit Glance für Garmin-Uhren (zuerst Venu 2 / 2S / 2 Plus):
kcal heute / Ziel, Wasser / Ziel, Wasser per Menü (+250 / +500 ml) eintragen.

## Aufbau

```
Garmin-Uhr ──(Bluetooth)── Garmin Connect (Handy) ──HTTPS──► Edge Function watch-api ──► Supabase
                                                                    ▲
AvoraSport-App: Code einlösen, Ziele hochladen ─────────────────────┘
```

- **Kein nativer Code in der Handy-App.** Die Uhr spricht über Garmin Connect
  direkt mit `supabase/functions/watch-api`; AvoraSport muss dafür nicht laufen
  (funktioniert mit Android und iPhone).
- **Kopplung per Code:** Uhr ruft `pair_start` → bekommt geheimen Token + Code
  (15 min gültig) → Nutzer gibt den Code in der App ein (Profil → Smartwatch →
  Garmin, `pair_claim`) → ab dann gilt der Token. Der Server speichert nur den
  SHA-256-Hash (`watch_links.token_hash`).
- **Ziele:** kcal- und Wasserziel rechnet nur die App → Dashboard schreibt sie
  nach `watch_goals` (`lib/garmin.ts → syncWatchGoals`). Ist-Werte zählt
  `watch-api` direkt aus `food_logs` / `water_intakes` (lokaler Tag der Uhr).
- **Entkoppeln:** App löscht die Zeile in `watch_links` → Uhr bekommt 401 →
  verwirft den Token und zeigt einen neuen Code.
- **Glance:** liest nur den Cache; ein Hintergrund-Dienst (`BgService`) holt
  alle 15 Minuten neue Werte.

| Teil | Ort |
|---|---|
| Uhr-App (Monkey C) | `garmin/` (`manifest.xml`, `source/`, `resources*/`) |
| Server | `supabase/functions/watch-api/`, Migration `20261128200000_watch_links.sql` |
| App | `lib/garmin.ts`, `components/GarminConnect.tsx`, `app/(app)/smartwatch.tsx` |

## Einrichten (einmalig)

1. Connect IQ **SDK-Manager** von Garmin, mit Garmin-Konto anmelden, SDK
   installieren und die Geräte **Venu 2 / 2S / 2 Plus** laden.
2. **Entwicklerschlüssel:** `%USERPROFILE%\.avora\garmin\developer_key.der`
   (nicht im Repo). **Sichern!** Jedes Store-Update muss mit demselben
   Schlüssel signiert sein — geht er verloren, ist ein Update der App unmöglich.

## Bauen

```sh
SDK="$APPDATA/Garmin/ConnectIQ/Sdks/<connectiq-sdk-…>/bin"
"$SDK/monkeyc" -f garmin/monkey.jungle -d venu2 -y ~/.avora/garmin/developer_key.der -o garmin/bin/avorasport-venu2.prg   # Test
"$SDK/monkeyc" -f garmin/monkey.jungle -e -r -y ~/.avora/garmin/developer_key.der -o garmin/bin/avorasport.iq            # Store-Paket
"$SDK/monkeydo" garmin/bin/avorasport-venu2.prg venu2                                                                     # Simulator
```

## Auf die eigene Uhr (ohne Store)

Uhr per USB an den PC → im Explorer `Venu 2 → Internal Storage → GARMIN → APPS`
→ `avorasport-venu2.prg` hineinkopieren → Uhr trennen. AvoraSport erscheint in
der Widget-Liste.

## Connect IQ Store

[apps.garmin.com/developer](https://apps.garmin.com/developer) → *Upload an App*
→ `avorasport.iq`, Beschreibung DE/EN, Screenshots, Datenschutz-Link
(`docs/datenschutz.html`). Garmin prüft meist innerhalb weniger Tage.
