/**
 * lib/garmin.ts — Garmin-Uhren (Connect-IQ-App in garmin/) koppeln und versorgen.
 *
 * Die Uhr spricht direkt mit der Edge Function watch-api (über Garmin Connect
 * auf dem Handy). Die App muss nur:
 *  - den Code von der Uhr einlösen (pair_claim),
 *  - gekoppelte Uhren anzeigen/entfernen (Tabelle watch_links, RLS),
 *  - die Tagesziele hochladen (watch_goals) — die berechnet nur die App.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/services/supabaseClient';

const LINKED_KEY = 'garmin.linked.v1';
const GOALS_KEY = 'garmin.goals.v1';

export type GarminDevice = {
  id: string;
  device_name: string | null;
  claimed_at: string | null;
  last_seen_at: string | null;
};

export type ClaimResult = { ok: true; deviceName: string | null } | { ok: false; reason: 'invalid_code' | 'network' };

const linkedListeners = new Set<() => void>();

/** Dashboard hört hierauf, um nach dem Koppeln sofort die Ziele hochzuladen. */
export function onGarminLinked(listener: () => void): () => void {
  linkedListeners.add(listener);
  return () => { linkedListeners.delete(listener); };
}

async function setLinked(linked: boolean) {
  try {
    await AsyncStorage.setItem(LINKED_KEY, linked ? '1' : '0');
    if (!linked) await AsyncStorage.removeItem(GOALS_KEY);
  } catch {
    // nur Optimierung
  }
}

export async function listGarminDevices(): Promise<GarminDevice[]> {
  const { data, error } = await supabase
    .from('watch_links')
    .select('id, device_name, claimed_at, last_seen_at')
    .eq('platform', 'garmin')
    .not('user_id', 'is', null)
    .order('claimed_at', { ascending: false });
  if (error) {
    console.warn('[garmin] list failed:', error.message);
    return [];
  }
  const devices = (data ?? []) as GarminDevice[];
  await setLinked(devices.length > 0);
  return devices;
}

export async function claimGarminCode(code: string): Promise<ClaimResult> {
  const { data, error } = await supabase.functions.invoke('watch-api', {
    body: { action: 'pair_claim', code },
  });
  if (error) {
    // 4xx = Code falsch/abgelaufen, alles andere = Verbindung
    const status = (error as { context?: { status?: number } }).context?.status;
    return { ok: false, reason: status && status >= 400 && status < 500 ? 'invalid_code' : 'network' };
  }
  if (!data?.ok) return { ok: false, reason: 'invalid_code' };
  await setLinked(true);
  await forceGoalsResync();
  linkedListeners.forEach((l) => l());
  return { ok: true, deviceName: data.deviceName ?? null };
}

export async function removeGarminDevice(id: string): Promise<boolean> {
  const { error } = await supabase.from('watch_links').delete().eq('id', id);
  if (error) console.warn('[garmin] remove failed:', error.message);
  return !error;
}

/**
 * Lädt kcal- und Wasserziel für die Uhr hoch (vom Dashboard aufgerufen).
 * Nur wenn eine Garmin-Uhr gekoppelt ist und sich die Ziele geändert haben.
 */
export async function syncWatchGoals(kcalGoal: number, waterGoalMl: number, proteinGoalG = 0): Promise<void> {
  try {
    if ((await AsyncStorage.getItem(LINKED_KEY)) !== '1') return;
    const key = `${Math.round(kcalGoal)}|${Math.round(waterGoalMl)}|${Math.round(proteinGoalG)}`;
    if ((await AsyncStorage.getItem(GOALS_KEY)) === key) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from('watch_goals').upsert({
      user_id: user.id,
      kcal_goal: Math.round(kcalGoal),
      water_goal_ml: Math.round(waterGoalMl),
      protein_goal_g: proteinGoalG > 0 ? Math.round(proteinGoalG) : null,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.warn('[garmin] goals sync failed:', error.message);
      return;
    }
    await AsyncStorage.setItem(GOALS_KEY, key);
  } catch (e) {
    console.warn('[garmin] goals sync failed:', e);
  }
}

/** Nach dem Koppeln sofort Ziele senden (Cache leeren erzwingt den Upload). */
export async function forceGoalsResync(): Promise<void> {
  try {
    await AsyncStorage.removeItem(GOALS_KEY);
  } catch {
    // egal
  }
}
