/**
 * lib/referral.ts — „Freunde werben Freunde“
 *
 * Server: supabase/migrations/20261129210000_finance_referrals.sql
 *   my_referral_code()        → eigener Code + Statistik (legt den Code an)
 *   redeem_referral_code(code) → Code eines Freundes einlösen (7 Tage nach Registrierung)
 * Der Werbende wird per Trigger belohnt, sobald der Geworbene seine erste
 * echte KI-Aktion nutzt. Bonus, Obergrenze usw. stehen im Admin-Panel → Finanzen.
 */

import { supabase } from '@/services/supabaseClient';

export interface ReferralInfo {
  code: string;
  enabled: boolean;
  bonusNew: number;
  bonusReferrer: number;
  max: number;
  invited: number;
  rewarded: number;
  wasReferred: boolean;
  canRedeem: boolean;
}

export type RedeemError =
  | 'invalid_code'
  | 'own_code'
  | 'already_referred'
  | 'too_late'
  | 'mutual'
  | 'referrer_limit'
  | 'disabled'
  | 'generic';

export type RedeemResult = { ok: true; bonus: number } | { ok: false; reason: RedeemError };

/** Öffentliche Seite, auf die der Teilen-Text verlinkt. */
export const INVITE_URL = 'https://milan-muc.de/avorasport/';

const KNOWN_ERRORS: RedeemError[] = ['invalid_code', 'own_code', 'already_referred', 'too_late', 'mutual', 'referrer_limit', 'disabled'];

/** Code normalisieren: Großbuchstaben, nur A–Z/0–9 (wie der Server). */
export function normalizeReferralCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function parseReferralInfo(raw: unknown): ReferralInfo | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r.code !== 'string') return null;
  return {
    code: r.code,
    enabled: r.enabled === true,
    bonusNew: Number(r.bonus_new ?? 0),
    bonusReferrer: Number(r.bonus_referrer ?? 0),
    max: Number(r.max ?? 0),
    invited: Number(r.invited ?? 0),
    rewarded: Number(r.rewarded ?? 0),
    wasReferred: r.was_referred === true,
    canRedeem: r.can_redeem === true,
  };
}

export function parseRedeemResult(raw: unknown): RedeemResult {
  const r = raw as Record<string, unknown> | null;
  if (r?.ok === true) return { ok: true, bonus: Number(r.bonus ?? 0) };
  const reason = typeof r?.reason === 'string' && (KNOWN_ERRORS as string[]).includes(r.reason) ? (r.reason as RedeemError) : 'generic';
  return { ok: false, reason };
}

export async function getMyReferral(): Promise<ReferralInfo | null> {
  const { data, error } = await supabase.rpc('my_referral_code');
  if (error) {
    console.warn('[referral] my_referral_code fehlgeschlagen:', error.message);
    return null;
  }
  return parseReferralInfo(data);
}

export async function redeemReferralCode(code: string): Promise<RedeemResult> {
  const normalized = normalizeReferralCode(code);
  if (normalized.length < 4) return { ok: false, reason: 'invalid_code' };
  const { data, error } = await supabase.rpc('redeem_referral_code', { p_code: normalized });
  if (error) {
    console.warn('[referral] redeem fehlgeschlagen:', error.message);
    return { ok: false, reason: 'generic' };
  }
  return parseRedeemResult(data);
}
