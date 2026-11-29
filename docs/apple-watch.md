# Apple-Watch-App

Gegenstück zur Wear-OS-App (`docs/wear-os.md`). Gleiche Funktionen
(Tagesübersicht, Wasser, laufendes Training), gleiches JS-API
(`modules/wear-sync`), Datenaustausch über **WatchConnectivity**.

> **Status:** App-ID + Profil `AvoraSportWatch` angelegt (Secret
> `IOS_WATCH_PROVISION_PROFILE_BASE64`). Der TestFlight-Workflow baut mit
> `AVORA_APPLE_WATCH=1` und signiert pro Target — die Watch-App ist ab dem
> nächsten Build auf `main` dabei. Lokal/ohne Variable baut iOS weiter ohne Watch.

## Aufbau

| Teil | Ort |
|---|---|
| Watch-App (SwiftUI, watchOS 10+) | `targets/watch/` — Xcode-Target via `@bacons/apple-targets` |
| iPhone-Brücke (Swift) | `modules/wear-sync/ios/` — `WCSession`, Warteschlange, Events |
| JS | unverändert: `lib/wearSync.ts`, `components/WearWatchSetting.tsx` |

- iPhone → Uhr: `updateApplicationContext` mit `summary` / `workout` (JSON).
  Ausschalten im Profil sendet einen leeren Kontext → Uhr leert die Anzeige.
- Uhr → iPhone: `sendMessage` (iPhone erreichbar; weckt die App im Hintergrund)
  bzw. `transferUserInfo` (Wasser, wenn nicht erreichbar — kommt später an).
  Trainings-Befehle nur per `sendMessage`.
- Unterschied zu Android: Es gibt keinen Headless-Task. Läuft kein JS, bleibt
  Wasser in der Warteschlange und wird beim nächsten App-Start gespeichert
  (mit dem Zeitpunkt des Tipps auf der Uhr).

## Kompilieren prüfen (ohne Mac)

GitHub → Actions → **iOS Watch Compile-Check** → *Run workflow*. Erzeugt das
Projekt mit Watch-Target und baut Uhr + iPhone-App für den Simulator, ohne
Signatur. **Vor dem Merge nach `main` laufen lassen** — das `WearSync`-Modul
(Swift) ist auch ohne Watch-Target Teil jedes iOS-Builds.

## Freischalten für TestFlight / App Store

1. **App-ID** im Apple-Developer-Portal: `com.avorasport.app.watchkitapp`
   (Explicit, keine besonderen Capabilities).
2. **Provisioning Profile** „App Store“ für diese App-ID, Name `AvoraSportWatch`,
   mit dem bestehenden Distribution-Zertifikat. Base64 als Secret
   `IOS_WATCH_PROVISION_PROFILE_BASE64` anlegen.
3. **`.github/workflows/ios-testflight.yml`** anpassen:
   - Schritt „Natives iOS-Projekt generieren“ mit `AVORA_APPLE_WATCH: '1'`.
   - Zweites Profil installieren (wie das erste, inkl. Längen-/SHA-Prüfung).
   - Beim `xcodebuild archive` **nicht** mehr global
     `PROVISIONING_PROFILE_SPECIFIER="AvoraSportApp"` setzen (würde auch das
     Watch-Target damit signieren) — stattdessen nach dem Prebuild pro Target
     setzen (z. B. Ruby-`xcodeproj`, kommt mit CocoaPods).
   - `ExportOptions.plist` → `provisioningProfiles` um
     `com.avorasport.app.watchkitapp` → `AvoraSportWatch` ergänzen.
4. Im App Store Connect erscheinen danach Watch-Screenshots als Pflichtfeld.

## Später

- Komplikation fürs Zifferblatt: zweites Target `type: 'watch-widget'`
  (WidgetKit) in `targets/watch-widget/`, Daten per App Group.
