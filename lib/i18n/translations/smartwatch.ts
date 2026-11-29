import { defineMessages } from '../define';

export default defineMessages(
  {
    rowTitle: 'Smartwatch',
    notSelected: 'Nicht ausgewählt',
    question: 'Welche Uhr nutzt du?',
    intro: 'Je nach Uhr kann AvoraSport direkt auf der Uhr laufen oder Daten über Apple Health bzw. Health Connect übernehmen.',
    detected: 'Erkannt: {{name}}',
    saveFailed: 'Auswahl konnte nicht gespeichert werden.',
    brands: {
      apple: 'Apple Watch',
      wearos: 'Wear OS',
      garmin: 'Garmin',
      fitbit: 'Fitbit',
      huawei: 'Huawei',
      amazfit: 'Amazfit / Zepp',
      polar: 'Polar',
      other: 'Andere Uhr',
      none: 'Keine Uhr',
    },
    brandHints: {
      wearos: 'Pixel Watch, Galaxy Watch, TicWatch …',
      other: 'Coros, Suunto, Withings …',
    },
    connectTitle: 'AvoraSport auf der Uhr',
    betaNote: 'Beta: Diese Uhr-App ist noch in der Testphase. Nicht alles ist schon perfekt – Rückmeldungen gern über Profil → Feedback.',
    appleSoon:
      'Die Apple-Watch-App ist in Arbeit. Bis dahin kommen Schritte und Aktivitätskalorien über Apple Health in die App – aktiviere dafür „Fitness-Daten teilen“ unter Profil → Geräte.',
    otherBrand:
      'Für {{brand}} gibt es keine eigene AvoraSport-App. Schritte und Trainings kommen in die App, wenn die Hersteller-App sie an {{health}} weitergibt und „Fitness-Daten teilen“ unter Profil → Geräte aktiv ist.',
    none: 'Kein Problem – AvoraSport funktioniert auch ganz ohne Uhr.',
    healthIos: 'Apple Health',
    healthAndroid: 'Health Connect',
  },
  {
    rowTitle: 'Smartwatch',
    notSelected: 'Not selected',
    question: 'Which watch do you use?',
    intro: 'Depending on your watch, AvoraSport can run directly on it or import data via Apple Health or Health Connect.',
    detected: 'Detected: {{name}}',
    saveFailed: 'Could not save your choice.',
    brands: {
      apple: 'Apple Watch',
      wearos: 'Wear OS',
      garmin: 'Garmin',
      fitbit: 'Fitbit',
      huawei: 'Huawei',
      amazfit: 'Amazfit / Zepp',
      polar: 'Polar',
      other: 'Other watch',
      none: 'No watch',
    },
    brandHints: {
      wearos: 'Pixel Watch, Galaxy Watch, TicWatch …',
      other: 'Coros, Suunto, Withings …',
    },
    connectTitle: 'AvoraSport on your watch',
    betaNote: 'Beta: This watch app is still being tested. Not everything is perfect yet – feedback welcome via Profile → Feedback.',
    appleSoon:
      'The Apple Watch app is in the works. Until then, steps and active calories come in via Apple Health – turn on “Share fitness data” under Profile → Devices.',
    otherBrand:
      'There is no dedicated AvoraSport app for {{brand}}. Steps and workouts come into the app if the manufacturer’s app shares them with {{health}} and “Share fitness data” is on under Profile → Devices.',
    none: 'No problem – AvoraSport works perfectly without a watch.',
    healthIos: 'Apple Health',
    healthAndroid: 'Health Connect',
  },
);
