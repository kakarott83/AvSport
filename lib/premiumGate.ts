/**
 * lib/premiumGate.ts
 *
 * Kleine Helfer für die „weiche" Bezahlschranke: Free-User dürfen die
 * KI-Features nutzen, bis ein Limit greift (services/gemini/client.ts) — dann
 * wird statt einer Fehlermeldung die Paywall gezeigt.
 *
 * Seit den Kontingenten pro Funktion (Migration
 * 20261118220000_ai_feature_quotas.sql) muss dabei der Tarif berücksichtigt
 * werden: Einem Premium-Abonnenten, der seine 4 Speisepläne des Monats
 * verbraucht hat, eine Paywall zu zeigen, wäre sinnlos — er bekommt die
 * Meldung des Fehlers zu sehen.
 */

import type { Router } from 'expo-router';

import { GeminiDailyLimitError, GeminiFeatureLimitError } from '@/services/gemini/client';

export const PAYWALL_ROUTE = '/paywall' as const;

/** War der Fehler das erreichte KI-Tageslimit? */
export function isDailyLimitError(err: unknown): boolean {
  return (
    err instanceof GeminiDailyLimitError ||
    (err as { name?: string })?.name === 'GeminiDailyLimitError'
  );
}

/** War der Fehler ein erschöpftes Kontingent einer einzelnen Funktion? */
export function isFeatureLimitError(err: unknown): boolean {
  return (
    err instanceof GeminiFeatureLimitError ||
    (err as { name?: string })?.name === 'GeminiFeatureLimitError'
  );
}

/**
 * Soll für diesen Fehler die Paywall erscheinen? Nur bei Free-Accounts:
 * Tageslimit immer, Funktions-Kontingent nur, solange der Nutzer nicht schon
 * zahlt (`tier`).
 */
export function shouldShowPaywall(err: unknown): boolean {
  if (isDailyLimitError(err)) return true;
  if (isFeatureLimitError(err)) {
    return (err as GeminiFeatureLimitError).tier !== 'premium';
  }
  return false;
}

/** Paywall öffnen (Modal). */
export function openPaywall(router: Router): void {
  router.push(PAYWALL_ROUTE);
}
