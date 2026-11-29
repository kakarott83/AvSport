/**
 * Reine Auswertung von RevenueCat-Events für Einzelkäufe (KI-Pakete) und die
 * Einnahmen-Übersicht im Admin-Panel. Importfrei → läuft in Deno und Jest.
 *
 * Pakete (Verbrauchsartikel, in App Store Connect / Play Console unter
 * denselben IDs anlegen, siehe docs/pricing.md):
 *   avora_scans_20       → 20 Essensanalysen  (quota_group 'scan')
 *   avora_training_plan  → 1 KI-Trainingsplan (quota_group 'training_plan')
 *   avora_meal_plan      → 1 KI-Speiseplan    (quota_group 'meal_plan')
 */

export interface RevenueCatPurchaseEvent {
  id?: string;
  type?: string;
  app_user_id?: string;
  original_app_user_id?: string;
  product_id?: string;
  transaction_id?: string;
  original_transaction_id?: string;
  store?: string;
  environment?: string;
  currency?: string;
  /** Preis in USD (negativ bei Erstattungen, 0 bei Testphasen). */
  price?: number | null;
  price_in_purchased_currency?: number | null;
  tax_percentage?: number | null;
  commission_percentage?: number | null;
  cancel_reason?: string;
  event_timestamp_ms?: number;
  purchased_at_ms?: number;
}

export type CreditGroup = 'scan' | 'training_plan' | 'meal_plan';

export const CREDIT_PRODUCTS: Record<string, { group: CreditGroup; amount: number }> = {
  avora_scans_20: { group: 'scan', amount: 20 },
  avora_training_plan: { group: 'training_plan', amount: 1 },
  avora_meal_plan: { group: 'meal_plan', amount: 1 },
};

/** Schätzwerte, falls RevenueCat (noch) keine Prozentsätze mitschickt. */
export const FALLBACK_TAX = 0.16; // 19 % USt. im Bruttopreis enthalten
export const FALLBACK_COMMISSION = 0.15; // Small-Business-Programm Apple / Google

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Google hängt teils „:basisplan“ an die Produkt-ID — für die Zuordnung abschneiden. */
export function baseProductId(productId: string | undefined | null): string {
  return (productId ?? '').trim().split(':')[0];
}

export function creditProduct(productId: string | undefined | null) {
  return CREDIT_PRODUCTS[baseProductId(productId)] ?? null;
}

export function eventUserId(event: RevenueCatPurchaseEvent): string | null {
  const id = (event.app_user_id ?? event.original_app_user_id ?? '').trim();
  return UUID_RE.test(id) ? id : null;
}

function isRefund(event: RevenueCatPurchaseEvent): boolean {
  const type = (event.type ?? '').toUpperCase();
  return type === 'REFUND' || (type === 'CANCELLATION' && event.cancel_reason === 'CUSTOMER_SUPPORT');
}

export interface CreditGrant {
  userId: string;
  group: CreditGroup;
  amount: number;
  transactionId: string;
  productId: string;
}

/** Kauf eines Pakets → Guthaben gutschreiben; Erstattung → wieder abziehen. */
export function resolveCreditGrant(event: RevenueCatPurchaseEvent | null | undefined): CreditGrant | null {
  if (!event) return null;
  const product = creditProduct(event.product_id);
  const userId = eventUserId(event);
  if (!product || !userId) return null;

  const tx = (event.transaction_id ?? event.id ?? '').trim();
  if (!tx) return null;
  const type = (event.type ?? '').toUpperCase();

  if (type === 'NON_RENEWING_PURCHASE') {
    return { userId, group: product.group, amount: product.amount, transactionId: tx, productId: baseProductId(event.product_id) };
  }
  if (isRefund(event)) {
    return { userId, group: product.group, amount: -product.amount, transactionId: `refund:${tx}`, productId: baseProductId(event.product_id) };
  }
  return null;
}

export interface RevenueRow {
  rc_event_id: string;
  user_id: string | null;
  event_type: string;
  product_id: string | null;
  kind: 'subscription' | 'pack' | 'refund';
  store: string | null;
  environment: string | null;
  currency: string | null;
  price_local: number | null;
  price_usd: number;
  net_usd: number;
  occurred_at: string;
}

const pct = (v: unknown, fallback: number) => (typeof v === 'number' && v >= 0 && v < 1 ? v : fallback);

/** Jedes Event mit Preis ≠ 0 wird als Einnahme (bzw. Erstattung) erfasst. */
export function resolveRevenue(event: RevenueCatPurchaseEvent | null | undefined): RevenueRow | null {
  if (!event?.id || typeof event.price !== 'number' || event.price === 0) return null;
  const price = event.price;
  const net = price * (1 - pct(event.tax_percentage, FALLBACK_TAX) - pct(event.commission_percentage, FALLBACK_COMMISSION));
  const ts = event.event_timestamp_ms ?? event.purchased_at_ms ?? Date.now();
  return {
    rc_event_id: event.id,
    user_id: eventUserId(event),
    event_type: (event.type ?? '').toUpperCase(),
    product_id: baseProductId(event.product_id) || null,
    kind: price < 0 ? 'refund' : creditProduct(event.product_id) ? 'pack' : 'subscription',
    store: event.store ?? null,
    environment: event.environment ?? null,
    currency: event.currency ?? null,
    price_local: typeof event.price_in_purchased_currency === 'number' ? event.price_in_purchased_currency : null,
    price_usd: Math.round(price * 10000) / 10000,
    net_usd: Math.round(net * 10000) / 10000,
    occurred_at: new Date(ts).toISOString(),
  };
}
