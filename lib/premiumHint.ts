/**
 * lib/premiumHint.ts — dezenter eigener Premium-Hinweis (keine fremde Werbung)
 *
 * Preismodell 11/2026: Gratis-Nutzer sehen ab dem 30. Tag nach der
 * Registrierung auf dem Dashboard eine kleine Karte „Gefällt dir AvoraSport?“.
 * „Später“ blendet sie für 14 Tage aus. Nie für Premium oder Friends.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'premiumHint.dismissedAt.v1';
export const HINT_MIN_ACCOUNT_AGE_DAYS = 30;
export const HINT_SNOOZE_DAYS = 14;
const DAY = 24 * 3600 * 1000;

export function shouldShowPremiumHint(opts: {
  isPremium: boolean;
  tier: string | null | undefined;
  signedUpAt: string | null | undefined;
  dismissedAt: number | null;
  now?: number;
}): boolean {
  const now = opts.now ?? Date.now();
  if (opts.isPremium || opts.tier === 'friends' || opts.tier === 'premium') return false;
  const signedUp = opts.signedUpAt ? Date.parse(opts.signedUpAt) : NaN;
  if (!Number.isFinite(signedUp) || now - signedUp < HINT_MIN_ACCOUNT_AGE_DAYS * DAY) return false;
  if (opts.dismissedAt != null && now - opts.dismissedAt < HINT_SNOOZE_DAYS * DAY) return false;
  return true;
}

export async function getHintDismissedAt(): Promise<number | null> {
  try {
    const v = await AsyncStorage.getItem(KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

export async function dismissPremiumHint(now: number = Date.now()): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, String(now));
  } catch {
    // unkritisch
  }
}
