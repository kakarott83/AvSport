jest.mock('@/services/supabaseClient', () => ({ supabase: { rpc: jest.fn() } }));

import { normalizeReferralCode, parseRedeemResult, parseReferralInfo } from './referral';

describe('referral', () => {
  it('normalisiert Codes wie der Server', () => {
    expect(normalizeReferralCode(' av-k3q7 mx ')).toBe('AVK3Q7MX');
  });

  it('liest die Infos von my_referral_code', () => {
    expect(
      parseReferralInfo({ code: 'AVK3Q7MX', enabled: true, bonus_new: 5, bonus_referrer: 10, max: 10, invited: 2, rewarded: 1, was_referred: false, can_redeem: true }),
    ).toEqual({ code: 'AVK3Q7MX', enabled: true, bonusNew: 5, bonusReferrer: 10, max: 10, invited: 2, rewarded: 1, wasReferred: false, canRedeem: true });
    expect(parseReferralInfo(null)).toBeNull();
  });

  it('übersetzt Server-Antworten beim Einlösen', () => {
    expect(parseRedeemResult({ ok: true, bonus: 5 })).toEqual({ ok: true, bonus: 5 });
    expect(parseRedeemResult({ ok: false, reason: 'own_code' })).toEqual({ ok: false, reason: 'own_code' });
    expect(parseRedeemResult({ ok: false, reason: 'weird' })).toEqual({ ok: false, reason: 'generic' });
  });
});
