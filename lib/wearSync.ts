/**
 * lib/wearSync.ts — Datenabgleich mit der Wear-OS-Uhr (Android).
 *
 *  - Tageswerte (kcal gegessen/Ziel, Wasser/Ziel) → Uhr-Startseite + Tile.
 *    Das kcal-Ziel kommt vom Dashboard (useCalorieGoal), alles andere wird
 *    hier direkt aus Supabase gezählt. Der letzte Stand liegt in AsyncStorage,
 *    damit auch der Headless-Task (App geschlossen) vollständige Werte schickt.
 *  - Wasser von der Uhr landet nativ in einer Warteschlange
 *    (modules/wear-sync/PendingQueue) und wird hier nach Supabase geschrieben —
 *    mit dem Zeitpunkt, an dem auf der Uhr getippt wurde.
 *
 * Die Anbindung ist pro Gerät im Profil schaltbar (Standard: aus) — ohne
 * Freigabe wird nichts an die Uhr geschickt und nichts dafür abgefragt.
 * Wasser, das auf der Uhr eingetragen wurde, wird trotzdem gespeichert
 * (das ist eine bewusste Eingabe des Nutzers).
 *
 * Alles best-effort: Ohne Uhr / auf iOS passiert schlicht nichts.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import {
  addPendingMessagesListener,
  clearWatchData,
  getPendingMessages,
  isWearSyncAvailable,
  putDailySummary,
  putWorkoutState,
  removePendingMessages,
} from '@/modules/wear-sync';
import { supabase } from '@/services/supabaseClient';

export const WEAR_HEADLESS_TASK = 'AvoraWearSync';

const SUMMARY_CACHE_KEY = 'wear.summary.v1';
const ENABLED_KEY = 'wear.enabled.v1';
const API_TOKEN_KEY = 'wear.apiToken.v1';
const PATH_WATER_ADD = '/avora/water/add';
const MAX_WATER_ML = 2000; // Plausibilitätsgrenze pro Eintrag

export type WearDailySummary = {
  date: string;        // lokales Datum YYYY-MM-DD
  kcalEaten: number;
  kcalGoal: number;
  waterMl: number;
  waterGoalMl: number;
  proteinG: number;
  proteinGoalG: number;
  steps: number;       // vom Handy (Apple Health / Health Connect)
  stepGoal: number;
  /** Apple Watch: Zugang zu watch-api (Trainingspläne, Sätze speichern). */
  apiToken?: string;
};

/**
 * Apple Watch: Token für watch-api holen (einmal pro Gerät). Das iPhone ist
 * eingeloggt und reicht ihn mit den Tageswerten an die Watch weiter — kein
 * Kopplungscode nötig. Ohne Netz bleibt er leer und wird beim nächsten Mal geholt.
 */
async function ensureApiToken(): Promise<string | undefined> {
  if (Platform.OS !== 'ios') return undefined;
  try {
    const stored = await AsyncStorage.getItem(API_TOKEN_KEY);
    if (stored) return stored;
    const { data, error } = await supabase.functions.invoke('watch-api', {
      body: { action: 'pair_direct', platform: 'apple', deviceName: 'Apple Watch' },
    });
    if (error || typeof data?.token !== 'string') return undefined;
    await AsyncStorage.setItem(API_TOKEN_KEY, data.token);
    return data.token;
  } catch (e) {
    console.warn('[wearSync] Watch-Token nicht erhalten:', e);
    return undefined;
  }
}

function localDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function todayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

// ── An/Aus (pro Gerät) ───────────────────────────────────────────────────────

let enabledCache: boolean | null = null;
const enabledListeners = new Set<(enabled: boolean) => void>();

export async function isWearEnabled(): Promise<boolean> {
  if (!isWearSyncAvailable) return false;
  if (enabledCache !== null) return enabledCache;
  try {
    enabledCache = (await AsyncStorage.getItem(ENABLED_KEY)) === '1';
  } catch {
    enabledCache = false;
  }
  return enabledCache;
}

export function onWearEnabledChange(listener: (enabled: boolean) => void): () => void {
  enabledListeners.add(listener);
  return () => { enabledListeners.delete(listener); };
}

/**
 * Schaltet die Uhr-Anbindung. An: sofort aktuelle Tageswerte schicken.
 * Aus: Werte und Training von der Uhr entfernen.
 */
export async function setWearEnabled(enabled: boolean): Promise<void> {
  if (!isWearSyncAvailable) return;
  enabledCache = enabled;
  try {
    await AsyncStorage.setItem(ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // Wert bleibt für diese Sitzung im Speicher
  }
  enabledListeners.forEach((l) => l(enabled));

  if (enabled) {
    // Cache als „veraltet“ markieren (Ziele bleiben), damit garantiert gesendet wird.
    const cached = await readCachedSummary();
    if (cached) {
      try {
        await AsyncStorage.setItem(SUMMARY_CACHE_KEY, JSON.stringify({ ...cached, date: '' }));
      } catch {
        // egal
      }
    }
    await refreshWatchTotals();
  } else {
    await clearWatchData();
  }
}

// ── Tageswerte ───────────────────────────────────────────────────────────────

async function readCachedSummary(): Promise<WearDailySummary | null> {
  try {
    const raw = await AsyncStorage.getItem(SUMMARY_CACHE_KEY);
    return raw ? (JSON.parse(raw) as WearDailySummary) : null;
  } catch {
    return null;
  }
}

/**
 * Schickt die Tageswerte an die Uhr. Fehlende Felder kommen aus dem letzten
 * gesendeten Stand (Ziele bleiben über den Tageswechsel erhalten, Ist-Werte nicht).
 */
export async function syncSummaryToWatch(partial: Partial<Omit<WearDailySummary, 'date'>>): Promise<void> {
  if (!(await isWearEnabled())) return;
  const today = localDateKey();
  const cached = await readCachedSummary();
  const sameDay = cached?.date === today;

  const summary: WearDailySummary = {
    date: today,
    kcalEaten: partial.kcalEaten ?? (sameDay ? cached!.kcalEaten : 0),
    kcalGoal: partial.kcalGoal ?? cached?.kcalGoal ?? 0,
    waterMl: partial.waterMl ?? (sameDay ? cached!.waterMl : 0),
    waterGoalMl: partial.waterGoalMl ?? cached?.waterGoalMl ?? 0,
    proteinG: partial.proteinG ?? (sameDay ? cached!.proteinG ?? 0 : 0),
    proteinGoalG: partial.proteinGoalG ?? cached?.proteinGoalG ?? 0,
    steps: partial.steps ?? (sameDay ? cached!.steps ?? 0 : 0),
    stepGoal: partial.stepGoal ?? cached?.stepGoal ?? 0,
    apiToken: await ensureApiToken(),
  };

  const keys: (keyof WearDailySummary)[] = [
    'kcalEaten', 'kcalGoal', 'waterMl', 'waterGoalMl', 'proteinG', 'proteinGoalG', 'steps', 'stepGoal', 'apiToken',
  ];
  if (cached && sameDay && keys.every((k) => cached[k] === summary[k])) {
    return; // nichts Neues — Data-Layer-Traffic sparen
  }

  try {
    await AsyncStorage.setItem(SUMMARY_CACHE_KEY, JSON.stringify(summary));
  } catch {
    // Cache ist nur eine Optimierung
  }
  await putDailySummary(summary);
}

/** Zählt die heutigen Ist-Werte direkt in Supabase (für Headless-Task / nach Uhr-Eingaben). */
async function refreshTotalsFromDb(userId: string): Promise<void> {
  const { startIso, endIso } = todayRange();
  const [water, food] = await Promise.all([
    supabase.from('water_intakes').select('ml').eq('user_id', userId).gte('created_at', startIso).lt('created_at', endIso),
    supabase.from('food_logs').select('calories, protein').eq('user_id', userId).gte('created_at', startIso).lt('created_at', endIso),
  ]);
  const partial: Partial<WearDailySummary> = {};
  if (!water.error) partial.waterMl = (water.data ?? []).reduce((sum, r: any) => sum + (r.ml ?? 0), 0);
  if (!food.error) {
    partial.kcalEaten = Math.round((food.data ?? []).reduce((sum, r: any) => sum + (r.calories ?? 0), 0));
    partial.proteinG = Math.round((food.data ?? []).reduce((sum, r: any) => sum + (r.protein ?? 0), 0));
  }
  await syncSummaryToWatch(partial);
}

/** Nach Änderungen in der App (Mahlzeit, Wasser): Ist-Werte neu zählen und an die Uhr schicken. */
export async function refreshWatchTotals(): Promise<void> {
  if (!(await isWearEnabled())) return;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) await refreshTotalsFromDb(user.id);
  } catch (e) {
    console.warn('[wearSync] refresh failed:', e);
  }
}

let draining: Promise<void> | null = null;

/**
 * Arbeitet die Warteschlange der Uhr ab und schickt danach frische Tageswerte.
 * Einträge bleiben liegen, wenn niemand eingeloggt ist oder das Speichern scheitert.
 */
export function drainWearQueue(): Promise<void> {
  if (!isWearSyncAvailable) return Promise.resolve();
  if (draining) return draining;
  draining = (async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const done: string[] = [];
      for (const msg of getPendingMessages()) {
        if (msg.path !== PATH_WATER_ADD) {
          done.push(msg.id); // unbekannt → verwerfen statt ewig liegen lassen
          continue;
        }
        let ml = 0;
        try {
          ml = Math.round(Number(JSON.parse(msg.data)?.ml));
        } catch {
          ml = 0;
        }
        if (!(ml > 0 && ml <= MAX_WATER_ML)) {
          done.push(msg.id);
          continue;
        }
        const { error } = await supabase.from('water_intakes').insert({
          user_id: user.id,
          ml,
          created_at: new Date(msg.ts || Date.now()).toISOString(),
        });
        if (error) {
          console.warn('[wearSync] Wasser von der Uhr nicht gespeichert:', error.message);
          break; // Rest bleibt in der Warteschlange
        }
        done.push(msg.id);
      }
      removePendingMessages(done);

      if (await isWearEnabled()) await refreshTotalsFromDb(user.id);
    } catch (e) {
      console.warn('[wearSync] drain failed:', e);
    } finally {
      draining = null;
    }
  })();
  return draining;
}

/** Zustand des laufenden Trainings an die Uhr (nur wenn die Anbindung an ist). */
export async function syncWorkoutToWatch(state: object): Promise<void> {
  if (!(await isWearEnabled())) return;
  await putWorkoutState(state);
}

/**
 * Im eingeloggten Bereich einmal starten: arbeitet Liegengebliebenes ab und
 * reagiert auf neue Uhr-Eingaben, solange die App läuft.
 */
export function startWearSync(): () => void {
  if (!isWearSyncAvailable) return () => {};
  void drainWearQueue();
  const sub = addPendingMessagesListener(() => { void drainWearQueue(); });
  return () => sub?.remove();
}

/** Headless-Task (App geschlossen): Warteschlange abarbeiten. Registriert in index.ts. */
export async function wearHeadlessTask(): Promise<void> {
  await drainWearQueue();
}
