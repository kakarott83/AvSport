# Garmin-App (Connect IQ)

Geräte-App mit Glance („Super App“, seit 02.12.2026 statt Widget) für Garmin-Uhren
(Venu 2 / 2S / 2 Plus, vívoactive 5). Grund für den Wechsel: Widgets beendet die Uhr
bei Inaktivität — ging das Display aus, war das laufende Training weg. Das Training
läuft jetzt als Aktivitäts-Aufzeichnung (Krafttraining, Permission `Fit`): jeder
Satz ist eine Runde, beim Beenden wird gespeichert (ohne erledigten Satz verworfen)
und erscheint auch in Garmin Connect.

- **Startseite:** fünf Kreise (2-1-2) — kcal übrig (grün), Schritte der Uhr
  (orange), Protein (rot), Wasser (blau) und **Training** in der Mitte.
  Jeder Kreis öffnet eine eigene Seite (`MetricView` bzw. `WaterView`) mit
  großem Ring, Wert, Ziel und Zusatzzeile (kcal/Protein: „Noch …“, Schritte:
  Strecke · Aktiv-Minuten); Training öffnet die Pläne. START → Menü.
- **Wasser:** eigener Bildschirm mit Ring, Tippen → +250 / 330 / 500 / 750 ml.
- **Training:** Pläne (bei Split-Plänen mit Tag) → Start auf der Uhr: Übung,
  Satz x/y, Wdh. × Gewicht bzw. Zeit-Countdown, Puls, Pausen-Ring mit Vibration,
  Zirkel mit Runden. Jeder Satz → `exercise_logs` (kcal wie die App).
- **Logo oben auf jeder Seite** → zurück zur Startseite (im Training mit
  Rückfrage). Unterseiten ersetzen sich gegenseitig (`switchToView`), darunter
  liegt immer die Startseite.
- **Glance:** „910 kcal übrig · 1,5 l“ + Balken (kcal, Wasser).

Hinweise zum Code: `BehaviorDelegate` liefert beim Tippen nur `onSelect` ohne
Koordinaten — Seiten mit Logo nutzen deshalb `PageDelegate` (InputDelegate).
Texte, die die Glance nutzt, brauchen `scope="glance"`. `Menu2` ist auf der
Venu 2 immer weiß → eigenes `DarkMenu`. `FONT_NUMBER_*` enthält nur Ziffern.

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

Simulator mit Beispieldaten (ohne Server): `-f garmin/demo.jungle` statt
`monkey.jungle`, dann `monkeydo … venu2`. `Demo.mc` ist im normalen Build
ausgeschlossen (`excludeAnnotations`). Für die Uhr mit `-r` (Release) bauen.

## Auf die eigene Uhr (ohne Store)

Uhr per USB an den PC → im Explorer `Venu 2 → Internal Storage → GARMIN → APPS`
→ `avorasport-venu2.prg` hineinkopieren → Uhr trennen. AvoraSport erscheint in
der Glance-Liste und unter den Apps/Aktivitäten (oberer rechter Knopf).

Garmin wendet auf Apps, die **aus der Glance-Liste** gestartet werden, eine
Zeitbegrenzung an; aus der **Aktivitäten-Liste** gestartet nie. Ob die laufende
Aufzeichnung die Begrenzung aus der Glance heraus aufhebt, ist auf der echten Uhr
zu prüfen — im Zweifel Training über die Aktivitäten-Liste starten.

## Connect IQ Store

[apps.garmin.com/developer](https://apps.garmin.com/developer) → *Upload an App*
→ `avorasport.iq`, Beschreibung DE/EN, Screenshots, Datenschutz-Link
(`docs/datenschutz.html`). Garmin prüft meist innerhalb weniger Tage.
