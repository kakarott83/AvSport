/**
 * App-Einstieg (package.json → main). Lädt expo-router wie bisher und
 * registriert den Headless-Task der Wear-OS-Brücke: Er läuft, wenn die Uhr
 * etwas schickt, während die App geschlossen ist (modules/wear-sync).
 */
import 'expo-router/entry';

import { AppRegistry } from 'react-native';

import { WEAR_HEADLESS_TASK, wearHeadlessTask } from '@/lib/wearSync';

AppRegistry.registerHeadlessTask(WEAR_HEADLESS_TASK, () => wearHeadlessTask);
