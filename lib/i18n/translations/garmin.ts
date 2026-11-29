import { defineMessages } from '../define';

export default defineMessages(
  {
    title: 'AvoraSport auf deiner Garmin',
    howTo: 'So koppelst du deine Uhr:',
    addAnother: 'Weitere Garmin-Uhr koppeln:',
    step1: 'AvoraSport aus dem Connect IQ Store auf die Uhr laden (Connect-IQ-App auf dem Handy).',
    step2: 'Auf der Uhr AvoraSport öffnen – dort erscheint ein 6-stelliger Code.',
    step3: 'Code hier eingeben und „Koppeln“ tippen.',
    connect: 'Koppeln',
    paired: '{{name}} ist gekoppelt.',
    invalidCode: 'Code unbekannt oder abgelaufen. Öffne AvoraSport auf der Uhr erneut für einen neuen Code.',
    networkError: 'Keine Verbindung – bitte später erneut versuchen.',
    connected: 'Gekoppelt',
    lastSeen: 'Zuletzt aktualisiert: {{time}}',
    removeTitle: '{{name}} entkoppeln?',
    removeHint: 'Die Uhr zeigt danach keine AvoraSport-Werte mehr an.',
    remove: 'Entkoppeln',
    healthHint:
      'Schritte und Trainings deiner Garmin kommen zusätzlich über {{health}} in die App, wenn Garmin Connect sie dorthin weitergibt und „Fitness-Daten teilen“ unter Profil → Geräte aktiv ist.',
  },
  {
    title: 'AvoraSport on your Garmin',
    howTo: 'How to pair your watch:',
    addAnother: 'Pair another Garmin watch:',
    step1: 'Install AvoraSport from the Connect IQ Store on your watch (Connect IQ app on your phone).',
    step2: 'Open AvoraSport on the watch – a 6-character code appears.',
    step3: 'Enter the code here and tap “Pair”.',
    connect: 'Pair',
    paired: '{{name}} is paired.',
    invalidCode: 'Unknown or expired code. Reopen AvoraSport on the watch to get a new one.',
    networkError: 'No connection – please try again later.',
    connected: 'Paired',
    lastSeen: 'Last updated: {{time}}',
    removeTitle: 'Unpair {{name}}?',
    removeHint: 'The watch will no longer show AvoraSport values.',
    remove: 'Unpair',
    healthHint:
      'Steps and workouts from your Garmin also come into the app via {{health}} if Garmin Connect shares them there and “Share fitness data” is on under Profile → Devices.',
  },
);
