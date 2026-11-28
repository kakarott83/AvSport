/**
 * modules/wear-sync — JS-Seite der Wear-OS-Brücke (nur Android).
 *
 * Auf iOS / ohne nativen Teil (Expo Go, Tests) sind alle Funktionen No-ops,
 * damit Aufrufer nicht nach Plattform unterscheiden müssen.
 */
import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core';
import { Platform } from 'react-native';

export type WatchMessage = { path: string; data: string };

export type PendingWatchMessage = { id: string; path: string; data: string; ts: number };

type WearSyncEvents = {
  onWatchMessage: (event: WatchMessage) => void;
  onPendingMessages: () => void;
};

export type WatchInfo = { id: string; name: string; appInstalled: boolean };

type WearSyncNative = {
  putDailySummary(json: string): Promise<void>;
  putWorkoutState(json: string): Promise<void>;
  getWatchStatus(): Promise<{ watches: WatchInfo[] }>;
  clearWatchData(): Promise<void>;
  getPendingMessages(): string;
  removePendingMessages(ids: string[]): void;
  addListener<E extends keyof WearSyncEvents>(event: E, listener: WearSyncEvents[E]): EventSubscription;
};

const native: WearSyncNative | null =
  Platform.OS === 'android' ? requireOptionalNativeModule<WearSyncNative>('WearSync') : null;

export const isWearSyncAvailable = native != null;

/** Tageswerte an die Uhr (Startseite + Tile). Fehler (kein Play Services o. Ä.) werden geschluckt. */
export async function putDailySummary(summary: object): Promise<void> {
  if (!native) return;
  try {
    await native.putDailySummary(JSON.stringify(summary));
  } catch (e) {
    console.warn('[wear-sync] putDailySummary failed:', e);
  }
}

/** Zustand des laufenden Trainings an die Uhr; `{ active: false }` beendet die Anzeige. */
export async function putWorkoutState(state: object): Promise<void> {
  if (!native) return;
  try {
    await native.putWorkoutState(JSON.stringify(state));
  } catch (e) {
    console.warn('[wear-sync] putWorkoutState failed:', e);
  }
}

/** Verbundene Uhren (leer ohne Uhr / ohne Play Services / auf iOS). */
export async function getWatchStatus(): Promise<WatchInfo[]> {
  if (!native) return [];
  try {
    const { watches } = await native.getWatchStatus();
    return Array.isArray(watches) ? watches : [];
  } catch (e) {
    console.warn('[wear-sync] getWatchStatus failed:', e);
    return [];
  }
}

/** Entfernt Tageswerte + Training von der Uhr (beim Deaktivieren). */
export async function clearWatchData(): Promise<void> {
  if (!native) return;
  try {
    await native.clearWatchData();
  } catch (e) {
    console.warn('[wear-sync] clearWatchData failed:', e);
  }
}

export function getPendingMessages(): PendingWatchMessage[] {
  if (!native) return [];
  try {
    const parsed = JSON.parse(native.getPendingMessages());
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function removePendingMessages(ids: string[]): void {
  if (!native || ids.length === 0) return;
  native.removePendingMessages(ids);
}

export function addWatchMessageListener(listener: (event: WatchMessage) => void): EventSubscription | null {
  return native?.addListener('onWatchMessage', listener) ?? null;
}

export function addPendingMessagesListener(listener: () => void): EventSubscription | null {
  return native?.addListener('onPendingMessages', listener) ?? null;
}
