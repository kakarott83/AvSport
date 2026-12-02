import { defineMessages } from '../define';

/**
 * Texte für das "Was ist neu?"-Fenster. Pro Release ein Block unter
 * `releases`, Schlüssel = Release-ID aus lib/whatsNew.ts (Punkte durch _ ersetzt).
 */
export default defineMessages(
  {
    title: 'Neu in AvoraSport',
    subtitle: 'Das hat sich mit diesem Update geändert:',
    button: "Los geht's",
    releases: {
      r2026_12_02: {
        weightChart: {
          title: 'Gewichtsverlauf repariert',
          text: 'Das Diagramm auf dem Dashboard zeigt jetzt immer deine neuesten Messungen und passt vollständig in die Karte.',
        },
      },
      r2026_11_30: {
        aiActions: {
          title: '10 KI-Aktionen pro Monat gratis',
          text: 'Essensanalysen, Trainingspläne und Speisepläne teilen sich jetzt 10 kostenlose KI-Aktionen pro Monat – den Stand siehst du im Profil. Mehr gibt es mit Premium oder als einzelnes Paket.',
        },
        invite: {
          title: 'Freunde einladen',
          text: 'Unter Profil → Freunde einladen findest du deinen Code. Dein Freund bekommt Bonus-Aktionen – und du auch, sobald er loslegt.',
        },
      },
      r2026_11_29: {
        smartwatch: {
          title: 'AvoraSport auf deiner Smartwatch',
          text: 'Unter Profil → Geräte → Smartwatch wählst du deine Uhr. Auf Garmin (sowie als Beta auf Apple Watch und Wear OS) siehst du kcal, Schritte, Protein und Wasser, trägst Wasser ein und startest deine Trainingspläne direkt am Handgelenk.',
        },
        ringDetails: {
          title: 'Ringe antippen',
          text: 'Tippe im Dashboard auf einen Ring oder die Legende – dann siehst du den genauen Stand, z. B. 92 von 150 g Protein.',
        },
      },
      r2026_11_23: {
        mealPortions: {
          title: 'Portionen beim Scan',
          text: 'Zwei Teller gegessen? Im Scan-Ergebnis stellst du die Portionen ein – Kalorien und Makros werden automatisch hochgerechnet.',
        },
        editIngredients: {
          title: 'Erkannte Zutaten korrigieren',
          text: 'Hat der Foto-Scan etwas falsch erkannt? Tippe auf „Zutaten bearbeiten“, passe Namen und Mengen an und lass die Nährwerte neu berechnen. Außerdem fragt die App jetzt nach, bevor eine Mahlzeit gelöscht wird.',
        },
      },
      r2026_11_18: {
        deleteAccount: {
          title: 'Konto löschen & Datenschutz',
          text: 'Im Profil kannst du dein Konto jetzt selbst löschen – mit allen Daten, sofort und endgültig. Unter „Rechtliches“ steht neu die vollständige Datenschutzerklärung.',
        },
      },
      r2026_11_15: {
        trainingMethods: {
          title: 'Trainingsmethode frei wählbar',
          text: 'Der KI-Coach fragt jetzt nach deiner Trainingsmethode: Krafttraining, HIIT, CrossFit, Zirkeltraining, Calisthenics oder Ausdauer. Sie bestimmt Sätze, Pausen und Übungsauswahl deines Plans.',
        },
      },
      r2026_11_03: {
        ovulationTests: {
          title: 'Ovulationstests im Zykluskalender',
          text: 'Trag deine LH-Tests im Kalender ein oder übernimm sie aus Apple Health bzw. Health Connect. Ein positiver Test macht Eisprung und fruchtbares Fenster genauer. Keine Verhütungsmethode.',
        },
      },
      r2026_11_02: {
        tipOfTheDay: {
          title: 'Tipp des Tages',
          text: 'Auf der Startseite gibt es jetzt jeden Tag einen kurzen Fitness- oder Ernährungstipp, passend zu deinem Ziel. Ausschalten kannst du ihn im Profil.',
        },
        mealPlan: {
          title: 'Speiseplan',
          text: 'Im neuen Tab „Speiseplan“ erstellt dir die KI Mahlzeiten für bis zu 7 Tage, passend zu deinem Kalorien- und Proteinziel, mit Einkaufsliste. Gerichte trägst du mit einem Tipp ins Tagebuch ein.',
        },
      },
      r2026_10_19: {
        nutritionStats: {
          title: 'Ernährungs-Auswertung',
          text: 'Im Ernährungs-Tab unter „Auswertung“: Kalorien und Makros für 7, 30, 90 Tage, Monat, Jahr oder einen eigenen Zeitraum – mit Ø pro Tag, Verlauf und Top-Gerichten.',
        },
        pictogramsOnly: {
          title: 'Übungsdetails aufgeräumt',
          text: 'Die Übungsdetails zeigen jetzt nur noch das Piktogramm – übersichtlicher und schneller geladen.',
        },
      },
      r2026_10_18: {
        pictograms: {
          title: 'Übungen als Piktogramm',
          text: 'Im Training und in den Übungsdetails zeigt ein Piktogramm Start- und Endposition jeder Übung.',
        },
        mealReminder: {
          title: 'Mahlzeiten-Erinnerung',
          text: 'Lass dich täglich zu deiner Wunschzeit erinnern, deine Mahlzeiten einzutragen – im Profil einstellbar.',
        },
        dayLogAi: {
          title: 'Mahlzeiten am Tag erfassen',
          text: 'Unter „Tag erfassen“ einfach aufschreiben oder diktieren, was du gegessen hast – die KI listet die Gerichte und berechnet die Nährwerte.',
        },
        calendarTrend: {
          title: 'Verlauf im Kalender',
          text: 'Die Kalender-Statistik zeigt jetzt auch den Verlauf über die letzten 6 Monate.',
        },
        passwordToggle: {
          title: 'Passwort anzeigen',
          text: 'Beim Anmelden und Registrieren kannst du dein Passwort per Augen-Symbol einblenden.',
        },
      },
    },
  },
  {
    title: "What's new in AvoraSport",
    subtitle: 'This update brings:',
    button: "Let's go",
    releases: {
      r2026_12_02: {
        weightChart: {
          title: 'Weight chart fixed',
          text: 'The dashboard chart now always shows your latest measurements and fits completely inside the card.',
        },
      },
      r2026_11_30: {
        aiActions: {
          title: '10 free AI actions per month',
          text: 'Food analyses, training plans and meal plans now share 10 free AI actions per month – check your balance in your profile. Get more with Premium or as a single pack.',
        },
        invite: {
          title: 'Invite friends',
          text: 'Find your code under Profile → Invite friends. Your friend gets bonus actions – and so do you once they get started.',
        },
      },
      r2026_11_29: {
        smartwatch: {
          title: 'AvoraSport on your smartwatch',
          text: 'Pick your watch under Profile → Devices → Smartwatch. On Garmin (and in beta on Apple Watch and Wear OS) you see calories, steps, protein and water, log water and start your training plans right on your wrist.',
        },
        ringDetails: {
          title: 'Tap the rings',
          text: 'Tap a ring or its legend on the dashboard to see the exact value, e.g. 92 of 150 g protein.',
        },
      },
      r2026_11_23: {
        mealPortions: {
          title: 'Portions when scanning',
          text: 'Had two plates? Set the number of portions in the scan result – calories and macros are scaled automatically.',
        },
        editIngredients: {
          title: 'Fix recognized ingredients',
          text: 'Did the photo scan get something wrong? Tap “Edit ingredients”, adjust names and amounts and recalculate the nutrition values. The app also asks before a meal is deleted.',
        },
      },
      r2026_11_18: {
        deleteAccount: {
          title: 'Delete account & privacy',
          text: 'You can now delete your account yourself in your profile – with all data, immediately and permanently. “Legal” now also contains the full privacy policy.',
        },
      },
      r2026_11_15: {
        trainingMethods: {
          title: 'Pick your training method',
          text: 'The AI coach now asks how you want to train: strength training, HIIT, CrossFit, circuit training, calisthenics or endurance. Your choice drives the sets, rest and exercises in your plan.',
        },
      },
      r2026_11_03: {
        ovulationTests: {
          title: 'Ovulation tests in the cycle calendar',
          text: 'Log your LH tests in the calendar or import them from Apple Health or Health Connect. A positive test makes ovulation and the fertile window more accurate. Not a method of contraception.',
        },
      },
      r2026_11_02: {
        tipOfTheDay: {
          title: 'Tip of the day',
          text: 'The home screen now shows a short fitness or nutrition tip every day, matched to your goal. You can turn it off in your profile.',
        },
        mealPlan: {
          title: 'Meal plan',
          text: 'In the new “Meal plan” tab, the AI creates meals for up to 7 days that match your calorie and protein goals, with a shopping list. Log a dish to your journal with one tap.',
        },
      },
      r2026_10_19: {
        nutritionStats: {
          title: 'Nutrition insights',
          text: 'In the Nutrition tab under “Insights”: calories and macros for 7, 30, 90 days, this month, this year or a custom range – with daily averages, trend and top dishes.',
        },
        pictogramsOnly: {
          title: 'Cleaner exercise details',
          text: 'Exercise details now show just the pictogram – clearer and faster to load.',
        },
      },
      r2026_10_18: {
        pictograms: {
          title: 'Exercise pictograms',
          text: 'During training and in exercise details, a pictogram shows the start and end position of each exercise.',
        },
        mealReminder: {
          title: 'Meal reminder',
          text: 'Get a daily reminder at your preferred time to log your meals – set it up in your profile.',
        },
        dayLogAi: {
          title: "Log today's meals",
          text: 'In “Log day”, just type or dictate what you ate – the AI lists the dishes and calculates the nutrition.',
        },
        calendarTrend: {
          title: 'Calendar trend',
          text: 'The calendar stats now also show the trend over the last 6 months.',
        },
        passwordToggle: {
          title: 'Show password',
          text: 'When logging in or signing up, tap the eye icon to reveal your password.',
        },
      },
    },
  },
);
