/// <reference types="jest" />

import { creditProduct, resolveCreditGrant, resolveRevenue } from './credits';

const USER = '0b6f2a1e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';

describe('resolveCreditGrant', () => {
  it('schreibt beim Kauf eines Pakets Guthaben gut', () => {
    expect(
      resolveCreditGrant({ type: 'NON_RENEWING_PURCHASE', app_user_id: USER, product_id: 'avora_scans_20', transaction_id: 'tx1' }),
    ).toEqual({ userId: USER, group: 'scan', amount: 20, transactionId: 'tx1', productId: 'avora_scans_20' });
  });

  it('erkennt Google-Produkt-IDs mit Basisplan', () => {
    expect(creditProduct('avora_meal_plan:default')).toEqual({ group: 'meal_plan', amount: 1 });
  });

  it('zieht bei einer Erstattung wieder ab', () => {
    expect(
      resolveCreditGrant({
        type: 'CANCELLATION',
        cancel_reason: 'CUSTOMER_SUPPORT',
        app_user_id: USER,
        product_id: 'avora_training_plan',
        transaction_id: 'tx2',
      }),
    ).toMatchObject({ amount: -1, transactionId: 'refund:tx2', group: 'training_plan' });
  });

  it('ignoriert Abos, unbekannte Produkte und anonyme Nutzer', () => {
    expect(resolveCreditGrant({ type: 'INITIAL_PURCHASE', app_user_id: USER, product_id: 'avora_monthly', transaction_id: 't' })).toBeNull();
    expect(resolveCreditGrant({ type: 'NON_RENEWING_PURCHASE', app_user_id: USER, product_id: 'other', transaction_id: 't' })).toBeNull();
    expect(
      resolveCreditGrant({ type: 'NON_RENEWING_PURCHASE', app_user_id: '$RCAnonymousID:abc', product_id: 'avora_scans_20', transaction_id: 't' }),
    ).toBeNull();
  });
});

describe('resolveRevenue', () => {
  it('rechnet Netto aus Steuer und Store-Gebühr', () => {
    const r = resolveRevenue({
      id: 'e1',
      type: 'INITIAL_PURCHASE',
      app_user_id: USER,
      product_id: 'avora_monthly',
      price: 5.4,
      tax_percentage: 0.16,
      commission_percentage: 0.15,
      environment: 'PRODUCTION',
      event_timestamp_ms: Date.UTC(2026, 11, 1),
    });
    expect(r).toMatchObject({ kind: 'subscription', price_usd: 5.4, net_usd: 3.726, user_id: USER, occurred_at: '2026-12-01T00:00:00.000Z' });
  });

  it('nutzt Schätzwerte ohne Prozentsätze und erkennt Pakete', () => {
    const r = resolveRevenue({ id: 'e2', type: 'NON_RENEWING_PURCHASE', product_id: 'avora_scans_20', price: 2 });
    expect(r?.kind).toBe('pack');
    expect(r?.net_usd).toBeCloseTo(2 * (1 - 0.16 - 0.15));
  });

  it('erfasst Erstattungen negativ und ignoriert Gratis-Testphasen', () => {
    expect(resolveRevenue({ id: 'e3', type: 'CANCELLATION', price: -5.4 })?.kind).toBe('refund');
    expect(resolveRevenue({ id: 'e4', type: 'INITIAL_PURCHASE', price: 0 })).toBeNull();
  });
});
