/**
 * Prüfung der Finanz-Einstellungen aus dem Admin-Panel (Tab „Finanzen“), bevor
 * sie an admin_set_finance_settings gehen. Importfrei → Jest-testbar.
 */

export interface FinanceSettingsInput {
  free_budget_usd?: number | null;
  total_budget_usd?: number | null;
  warn_pct?: number;
  usd_per_eur?: number;
  fixed_costs?: { name: string; eur_month: number }[];
  referral_enabled?: boolean;
  referral_bonus_new?: number;
  referral_bonus_referrer?: number;
  referral_max?: number;
}

type Result = { ok: true; value: FinanceSettingsInput } | { ok: false; error: string };

const num = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v.replace(',', '.')))) return Number(v.replace(',', '.'));
  return null;
};

const isBlank = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

export function sanitizeFinanceSettings(raw: unknown): Result {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'settings fehlt.' };
  const r = raw as Record<string, unknown>;
  const out: FinanceSettingsInput = {};

  for (const key of ['free_budget_usd', 'total_budget_usd'] as const) {
    if (!(key in r)) continue;
    if (isBlank(r[key])) { out[key] = null; continue; }
    const n = num(r[key]);
    if (n == null || n < 0 || n > 100_000) return { ok: false, error: `Ungültiger Wert für ${key}.` };
    out[key] = Math.round(n * 100) / 100;
  }

  const ints: [keyof FinanceSettingsInput, number, number][] = [
    ['warn_pct', 1, 100],
    ['referral_bonus_new', 0, 100],
    ['referral_bonus_referrer', 0, 100],
    ['referral_max', 0, 1000],
  ];
  for (const [key, min, max] of ints) {
    if (!(key in r) || isBlank(r[key])) continue;
    const n = num(r[key]);
    if (n == null || !Number.isInteger(n) || n < min || n > max) return { ok: false, error: `Ungültiger Wert für ${key}.` };
    (out as Record<string, unknown>)[key] = n;
  }

  if ('usd_per_eur' in r && !isBlank(r.usd_per_eur)) {
    const n = num(r.usd_per_eur);
    if (n == null || n <= 0.2 || n > 5) return { ok: false, error: 'Ungültiger Wechselkurs.' };
    out.usd_per_eur = n;
  }

  if ('referral_enabled' in r) out.referral_enabled = r.referral_enabled === true;

  if ('fixed_costs' in r) {
    if (!Array.isArray(r.fixed_costs) || r.fixed_costs.length > 30) return { ok: false, error: 'Ungültige Fixkosten.' };
    const items: { name: string; eur_month: number }[] = [];
    for (const it of r.fixed_costs as Record<string, unknown>[]) {
      const name = typeof it?.name === 'string' ? it.name.trim().slice(0, 80) : '';
      const eur = num(it?.eur_month);
      if (!name && eur == null) continue;
      if (!name || eur == null || eur < 0 || eur > 100_000) return { ok: false, error: 'Ungültige Fixkosten-Zeile.' };
      items.push({ name, eur_month: Math.round(eur * 100) / 100 });
    }
    out.fixed_costs = items;
  }

  return { ok: true, value: out };
}
