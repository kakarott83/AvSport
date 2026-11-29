/**
 * lib/watchBrand.ts — welche Smartwatch nutzt jemand? (profiles.watch_brand)
 *
 * Steuert, was Profil → Smartwatch anzeigt (eigene Uhr-App vs. Hinweis auf
 * Apple Health / Health Connect) und liefert dem Admin-Panel die Verteilung.
 */
import { Platform } from 'react-native';

import { supabase } from '@/services/supabaseClient';

export const WATCH_BRANDS = ['apple', 'wearos', 'garmin', 'fitbit', 'huawei', 'amazfit', 'polar', 'other', 'none'] as const;
export type WatchBrand = (typeof WATCH_BRANDS)[number];

/** Marken, für die AvoraSport eine eigene Uhr-App hat (bzw. vorbereitet). */
export const NATIVE_WATCH_BRANDS: WatchBrand[] = ['apple', 'wearos'];

/**
 * Wählbare Marken je Plattform: Apple Watch geht nur mit iPhone,
 * Wear OS (ab Version 3) nur mit Android.
 */
export function watchBrandsForPlatform(os: string = Platform.OS): WatchBrand[] {
  return WATCH_BRANDS.filter((b) => (os === 'ios' ? b !== 'wearos' : b !== 'apple'));
}

/** Vorschlag, wenn die App eine Uhr erkennt und noch nichts gewählt ist. */
export function suggestedBrand(os: string = Platform.OS): WatchBrand {
  return os === 'ios' ? 'apple' : 'wearos';
}

export function isWatchBrand(value: unknown): value is WatchBrand {
  return typeof value === 'string' && (WATCH_BRANDS as readonly string[]).includes(value);
}

export async function loadWatchBrand(): Promise<WatchBrand | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('profiles').select('watch_brand').eq('id', user.id).maybeSingle();
  const value = (data as { watch_brand?: unknown } | null)?.watch_brand;
  return isWatchBrand(value) ? value : null;
}

export async function saveWatchBrand(brand: WatchBrand): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { error } = await supabase.from('profiles').update({ watch_brand: brand }).eq('id', user.id);
  if (error) console.warn('[watchBrand] save failed:', error.message);
  return !error;
}
