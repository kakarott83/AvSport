# Wear-OS-App

Die Uhr-App ist eine eigene native App (Kotlin + Compose for Wear OS) in `wear/`.
Sie funktioniert nur zusammen mit der Handy-App, Daten laufen über die
**Wearable Data Layer API**; auf der Uhr gibt es keinen Login.

## Funktionen (MVP)

- **Startseite:** kcal heute / Ziel, Wasser / Ziel, Buttons „+250 ml“ / „+500 ml“
- **Training:** läuft auf dem Handy ein Training, zeigt die Uhr Übung, Satz,
  Wdh./Gewicht; „Satz erledigt“, „Nächste Übung“, Pausen-Countdown mit Vibration
- **Tile** „AvoraSport heute“: kcal-Ring + Wasser, Tippen öffnet die App

## Aktivieren

Profil → Geräte & Synchronisation → **Smartwatch** → „Wear OS“ wählen → Schalter
(nur Android, pro Gerät in AsyncStorage `wear.enabled.v1`, Standard **aus**).
Die Markenwahl selbst landet in `profiles.watch_brand` (Admin-Panel: Kachel
„Smartwatches“); eine erkannte Uhr wird automatisch vorausgewählt. Der Schalter zeigt,
ob eine Uhr verbunden und AvoraSport darauf installiert ist (Capability
`avora_wear_app` aus `wear/src/main/res/values/wear.xml`); fehlt die App, führt ein
Link zum Play-Store-Eintrag.

- **Aus:** nichts wird an die Uhr geschickt oder dafür abgefragt; beim
  Ausschalten werden die DataItems auf der Uhr gelöscht.
- Wasser, das trotzdem auf der Uhr eingetippt wird, speichert das Handy immer.
- Ohne Daten zeigt die Uhr einen Hinweis, wo die Anbindung aktiviert wird.

## Aufbau

| Teil | Ort | Aufgabe |
|---|---|---|
| Uhr-App | `wear/` | UI, Tile, liest DataItems, schickt Nachrichten |
| Handy-Brücke | `modules/wear-sync/` (Expo-Modul, nur Android) | DataItems schreiben, Uhr-Nachrichten empfangen (`WearMessageService`), Warteschlange, Headless-Task |
| JS-Logik | `lib/wearSync.ts` | Tageswerte senden, Wasser von der Uhr nach Supabase |
| Training | `app/(app)/active-workout.tsx` | Zustand senden, Befehle der Uhr ausführen |
| Gradle | `plugins/withWearModule.js` | hängt `:wear` in das generierte `android/settings.gradle` ein |

Pfade (`/avora/...`) sind in `wear/.../data/Models.kt` und `modules/wear-sync` definiert
und müssen übereinstimmen.

**Wasser bei geschlossener App:** Die Nachricht landet in einer persistenten
Warteschlange; `WearMessageService` startet den Headless-Task `AvoraWearSync`
(registriert in `index.ts`), der sie mit dem Uhr-Zeitpunkt nach `water_intakes`
schreibt. Beim nächsten App-Start wird Liegengebliebenes ebenfalls abgearbeitet.

## Voraussetzungen der Data Layer

- **Gleiche applicationId** (`com.avorasport.app`) und **gleiche Signatur** wie
  die Handy-App. Debug: beide nutzen `android/app/debug.keystore`. EAS: die Uhr
  bindet `android/app/eas-build-inject-android-credentials.gradle` ein.
- versionCode der Uhr = 1.000.000 + versionCode der Handy-App (Play verlangt
  eindeutige Codes über alle Bundles).

## Bauen

Lokal (nach `npx expo prebuild -p android`):

```sh
cd android
./gradlew :wear:assembleDebug     # wear/build/outputs/apk/debug/wear-debug.apk
./gradlew :app:assembleDebug      # Handy-App mit wear-sync
```

EAS:

```sh
eas build -p android --profile wear-preview      # APK zum Testen
eas build -p android --profile wear-production   # AAB für die Play Console
```

Zum Testen müssen Handy- und Uhr-APK aus **demselben Profil-Typ** stammen
(beide Preview oder beide Debug), sonst passen die Signaturen nicht.

## Testen

- **Echte Uhr:** Uhr mit dem Handy koppeln (Wear-OS-App / Pixel-Watch-App),
  Entwickleroptionen + ADB-Debugging auf der Uhr aktivieren,
  `adb -s <uhr> install wear-debug.apk`.
- **Emulator:** Wear-OS-Systemimage installieren, Handy-Emulator mit Play Store
  + „Wear OS by Google“-App, Kopplung über den Pairing-Assistenten im
  Android-Studio-Device-Manager.

## Play Store

Die Uhr-App wird als **eigenes AAB im selben Play-Eintrag** hochgeladen
(Formfaktor „Wear OS“ unter *Einstellungen → Erweitert → Formfaktoren*
hinzufügen, dann Release im Wear-OS-Track). Google verlangt dafür Wear-Screenshots
und prüft die Uhr-App separat.
