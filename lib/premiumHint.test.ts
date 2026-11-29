import { shouldShowPremiumHint } from './premiumHint';

const DAY = 24 * 3600 * 1000;
const NOW = Date.UTC(2026, 11, 15);
const old = new Date(NOW - 40 * DAY).toISOString();

describe('shouldShowPremiumHint', () => {
  it('zeigt den Hinweis erst ab Tag 30 für Gratis-Nutzer', () => {
    expect(shouldShowPremiumHint({ isPremium: false, tier: 'free', signedUpAt: old, dismissedAt: null, now: NOW })).toBe(true);
    expect(
      shouldShowPremiumHint({ isPremium: false, tier: 'free', signedUpAt: new Date(NOW - 10 * DAY).toISOString(), dismissedAt: null, now: NOW }),
    ).toBe(false);
  });

  it('nie für Premium oder Friends', () => {
    expect(shouldShowPremiumHint({ isPremium: true, tier: 'premium', signedUpAt: old, dismissedAt: null, now: NOW })).toBe(false);
    expect(shouldShowPremiumHint({ isPremium: false, tier: 'friends', signedUpAt: old, dismissedAt: null, now: NOW })).toBe(false);
  });

  it('„Später“ pausiert 14 Tage', () => {
    expect(shouldShowPremiumHint({ isPremium: false, tier: 'free', signedUpAt: old, dismissedAt: NOW - 3 * DAY, now: NOW })).toBe(false);
    expect(shouldShowPremiumHint({ isPremium: false, tier: 'free', signedUpAt: old, dismissedAt: NOW - 15 * DAY, now: NOW })).toBe(true);
  });
});
