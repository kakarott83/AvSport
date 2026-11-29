/// <reference types="jest" />

import { sanitizeFinanceSettings } from './finance';

describe('sanitizeFinanceSettings', () => {
  it('übernimmt gültige Werte (auch mit Komma) und leere Budgets als „aus“', () => {
    expect(
      sanitizeFinanceSettings({
        free_budget_usd: '12,5',
        total_budget_usd: '',
        warn_pct: '75',
        usd_per_eur: 1.1,
        referral_enabled: true,
        referral_max: 10,
        fixed_costs: [{ name: 'Supabase Pro', eur_month: '25' }, { name: '', eur_month: '' }],
      }),
    ).toEqual({
      ok: true,
      value: {
        free_budget_usd: 12.5,
        total_budget_usd: null,
        warn_pct: 75,
        usd_per_eur: 1.1,
        referral_enabled: true,
        referral_max: 10,
        fixed_costs: [{ name: 'Supabase Pro', eur_month: 25 }],
      },
    });
  });

  it('lehnt ungültige Werte ab', () => {
    expect(sanitizeFinanceSettings({ free_budget_usd: -1 }).ok).toBe(false);
    expect(sanitizeFinanceSettings({ warn_pct: 0 }).ok).toBe(false);
    expect(sanitizeFinanceSettings({ referral_bonus_new: 2.5 }).ok).toBe(false);
    expect(sanitizeFinanceSettings({ fixed_costs: [{ name: 'X', eur_month: 'abc' }] }).ok).toBe(false);
    expect(sanitizeFinanceSettings(null).ok).toBe(false);
  });
});
