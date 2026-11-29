/**
 * services/gemini/client.ts
 *
 * Privater Client für KI-Anfragen. Wird nur innerhalb von services/gemini/
 * (und services/nutrition/foodRecognition.ts) verwendet.
 *
 * Gemini wird nicht mehr direkt aufgerufen, sondern über die Edge Function
 * supabase/functions/ai-proxy: Dort liegen der API-Key, die Limit-Prüfung
 * (Tageslimit, Monatslimit, Kosten-Deckel, Sperren — steuerbar im
 * Admin-Panel) und das Logging in ai_logs. Der Client kann die Limits damit
 * nicht mehr umgehen.
 */

import { supabase } from "@/services/supabaseClient";

// ─── Konfiguration ────────────────────────────────────────────────────────────

/**
 * Standard-Tageslimit für kostenlose Accounts. Der tatsächlich geltende Wert
 * kommt vom Server (public.ai_limit_defaults bzw. user_limits) — dieser Wert
 * dient nur als Fallback für die Fehlermeldung.
 */
const DEFAULT_DAILY_REQUEST_LIMIT = 10;

/**
 * Monatliches KI-Kostenlimit für Premium-Abonnenten (Standard, serverseitig in
 * public.ai_limit_defaults hinterlegt). Gemini rechnet in USD ab; es wird
 * bewusst konservativ 1 EUR ≈ 1 USD angenommen.
 */
const PREMIUM_MONTHLY_COST_CAP_EUR = 10;
const PREMIUM_MONTHLY_COST_CAP_USD = PREMIUM_MONTHLY_COST_CAP_EUR;

/**
 * Planungsannahme für die teuerste realistische Einzelanfrage — bewusst über
 * dem bisher in ai_logs beobachteten Maximum (~0,0166 $ für eine große
 * Trainingsplan-Generierung).
 */
const WORST_CASE_COST_PER_REQUEST_USD = 0.02;

/**
 * Konservative Untergrenze, wie viele Anfragen ein Premium-User pro Monat
 * mindestens hat, bevor der Kosten-Deckel greift — für Paywall-Texte o. Ä.
 */
export function estimateMinMonthlyPremiumRequests(): number {
  return Math.floor(PREMIUM_MONTHLY_COST_CAP_USD / WORST_CASE_COST_PER_REQUEST_USD);
}

function proxyUrl(): string {
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  if (!base) throw new Error("EXPO_PUBLIC_SUPABASE_URL ist nicht gesetzt");
  return `${base.replace(/\/+$/, "")}/functions/v1/ai-proxy`;
}

// ─── Fehler ───────────────────────────────────────────────────────────────────

/** Wird geworfen, wenn ein User sein tägliches KI-Anfragelimit erreicht hat. */
export class GeminiDailyLimitError extends Error {
  constructor(limit: number = DEFAULT_DAILY_REQUEST_LIMIT) {
    super(
      `Du hast dein tägliches Limit von ${limit} KI-Anfragen erreicht. ` +
        "Bitte versuche es morgen erneut.",
    );
    this.name = "GeminiDailyLimitError";
  }
}

/** Wird geworfen, wenn ein User sein monatliches KI-Anfragelimit erreicht hat. */
export class GeminiMonthlyLimitError extends Error {
  readonly tier: AiTier;

  constructor(limit?: number | null, tier: AiTier = "free") {
    super(
      (limit != null
        ? `Du hast dein monatliches Limit von ${limit} KI-Anfragen erreicht. `
        : "Du hast dein monatliches Limit an KI-Anfragen erreicht. ") +
        "Das Limit wird zu Monatsbeginn zurückgesetzt.",
    );
    this.name = "GeminiMonthlyLimitError";
    this.tier = tier;
  }
}

/**
 * Kostenbremse (finance_settings.free_budget_usd): Das Monatsbudget für
 * kostenlose KI-Nutzung ist ausgeschöpft. Premium und gekaufte Pakete laufen
 * weiter → Free-User sehen die Paywall.
 */
export class GeminiServiceBudgetError extends Error {
  constructor() {
    super(
      "Die kostenlosen KI-Aktionen sind für diesen Monat ausgeschöpft. " +
        "Mit Premium oder einem Paket geht es sofort weiter.",
    );
    this.name = "GeminiServiceBudgetError";
  }
}

/** Harte Obergrenze für alle KI-Kosten erreicht (finance_settings.total_budget_usd). */
export class GeminiServicePausedError extends Error {
  constructor() {
    super("Die KI-Funktionen sind vorübergehend pausiert. Bitte versuche es später erneut.");
    this.name = "GeminiServicePausedError";
  }
}

/** Wird geworfen, wenn ein Premium-User sein monatliches KI-Kostenlimit erreicht hat. */
export class GeminiCostLimitError extends Error {
  constructor() {
    super(
      `Du hast dein monatliches KI-Kostenlimit von ${PREMIUM_MONTHLY_COST_CAP_EUR}€ erreicht. ` +
        "Das Limit wird zu Monatsbeginn zurückgesetzt.",
    );
    this.name = "GeminiCostLimitError";
  }
}

/** Stufe aus ai_quota_status (profiles.is_premium / profiles.ai_tier). */
export type AiTier = "free" | "friends" | "premium";

/** Kontingent-Gruppen aus public.ai_group_limits. */
export type AiQuotaGroup = "scan" | "training_plan" | "meal_plan";

const QUOTA_GROUP_LABELS: Record<AiQuotaGroup, { singular: string; plural: string }> = {
  scan: { singular: "Mahlzeiten-Scan", plural: "Mahlzeiten-Scans" },
  training_plan: { singular: "Trainingsplan", plural: "Trainingspläne" },
  meal_plan: { singular: "Speiseplan", plural: "Speisepläne" },
};

/**
 * Wird geworfen, wenn das Kontingent EINER Funktion erschöpft ist (z. B. 4
 * Speisepläne im Monat), während andere KI-Funktionen weiter nutzbar sind.
 *
 * `tier` entscheidet über die Reaktion: Free-User sehen die Paywall
 * (lib/premiumGate.ts), Premium-Abonnenten nur diese Meldung — ihnen eine
 * Paywall zu zeigen, wäre sinnlos.
 */
export class GeminiFeatureLimitError extends Error {
  readonly group: AiQuotaGroup | null;
  readonly limit: number | null;
  readonly tier: AiTier;
  readonly period: "day" | "month";

  constructor(opts: {
    group?: AiQuotaGroup | null;
    limit?: number | null;
    tier?: AiTier;
    period: "day" | "month";
  }) {
    const group = opts.group ?? null;
    const limit = opts.limit ?? null;
    const label = group ? QUOTA_GROUP_LABELS[group] : null;
    const period = opts.period === "day" ? "heute" : "diesen Monat";
    const reset =
      opts.period === "day"
        ? "Morgen hast du wieder neue."
        : "Zu Monatsbeginn hast du wieder neue.";

    super(
      label && limit != null
        ? `Du hast ${period} alle ${limit} ${limit === 1 ? label.singular : label.plural} verbraucht. ${reset}`
        : `Du hast dein Kontingent für diese Funktion ${period} verbraucht. ${reset}`,
    );
    this.name = "GeminiFeatureLimitError";
    this.group = group;
    this.limit = limit;
    this.tier = opts.tier ?? "free";
    this.period = opts.period;
  }
}

/** Wird geworfen, wenn der Zugang zu den KI-Funktionen im Admin-Panel gesperrt wurde. */
export class GeminiAccessBlockedError extends Error {
  constructor() {
    super("Dein Zugang zu den KI-Funktionen ist derzeit gesperrt. Bitte wende dich an den Support.");
    this.name = "GeminiAccessBlockedError";
  }
}

// ─── Typen ────────────────────────────────────────────────────────────────────

/** Ein einzelner Inhaltsteil, den Gemini als Eingabe akzeptiert. */
export type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } };

/**
 * Welche App-Funktion die Anfrage auslöst — landet in ai_logs.feature und
 * erscheint im Admin-Panel in der Nutzung pro User.
 */
export type AiFeature =
  | "food_photo"
  | "food_text"
  | "nutrition_fallback"
  | "training_plan"
  | "exercise_detail"
  | "meal_plan"
  /** Einzelne Mahlzeit im Speiseplan tauschen — zählt nicht als KI-Aktion. */
  | "meal_swap"
  | "unknown";

interface ProxyErrorBody {
  error?: string;
  code?: string;
  quota?: {
    daily_limit?: number | null;
    monthly_limit?: number | null;
    tier?: AiTier;
    feature_group?: AiQuotaGroup | null;
    feature_daily_limit?: number | null;
    feature_monthly_limit?: number | null;
  };
}

function toLimitError(body: ProxyErrorBody): Error | null {
  switch (body.code) {
    case "daily_limit":
      return new GeminiDailyLimitError(body.quota?.daily_limit ?? DEFAULT_DAILY_REQUEST_LIMIT);
    case "monthly_limit":
      return new GeminiMonthlyLimitError(body.quota?.monthly_limit, body.quota?.tier);
    case "service_budget":
      return new GeminiServiceBudgetError();
    case "global_budget":
      return new GeminiServicePausedError();
    case "monthly_cost_cap":
      return new GeminiCostLimitError();
    case "feature_daily_limit":
      return new GeminiFeatureLimitError({
        group: body.quota?.feature_group,
        limit: body.quota?.feature_daily_limit,
        tier: body.quota?.tier,
        period: "day",
      });
    case "feature_monthly_limit":
      return new GeminiFeatureLimitError({
        group: body.quota?.feature_group,
        limit: body.quota?.feature_monthly_limit,
        tier: body.quota?.tier,
        period: "month",
      });
    case "blocked":
      return new GeminiAccessBlockedError();
    default:
      return null;
  }
}

// ─── Core-Request ─────────────────────────────────────────────────────────────

export async function geminiRequest(
  parts: GeminiPart[],
  feature: AiFeature = "unknown",
): Promise<string> {
  console.log("[Gemini] Call gestartet", {
    feature,
    parts: parts.length,
    hasImage: parts.some((p) => "inline_data" in p),
  });

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error("Bitte melde dich an, um die KI-Funktionen zu nutzen.");
  }

  const res = await fetch(proxyUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
      apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "",
    },
    body: JSON.stringify({ parts, feature }),
  });

  let body: (ProxyErrorBody & { text?: string }) | null = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok || !body?.text) {
    const limitError = body ? toLimitError(body) : null;
    if (limitError) throw limitError;
    const message = body?.error ?? `KI-Anfrage fehlgeschlagen (${res.status})`;
    console.error("[Gemini] Request fehlgeschlagen:", message);
    throw new Error(message);
  }

  return body.text
    .replace(/```json\s*/g, "")
    .replace(/```\s*/g, "")
    .trim();
}

// ─── Kontingent (für „Noch 7 von 10 KI-Aktionen“) ─────────────────────────────

/** Ausschnitt aus ai_quota_status (supabase/functions/ai-proxy, action 'quota'). */
export interface AiQuota {
  tier: AiTier;
  unlimited: boolean;
  /** Echte KI-Aktionen (Analyse, Trainingsplan, Speiseplan) diesen Monat. */
  used_month: number;
  monthly_limit: number | null;
  monthly_remaining: number | null;
  monthly_resets_at: string | null;
  /** Guthaben je Gruppe: scan / training_plan / meal_plan / bonus. */
  credits: Partial<Record<AiQuotaGroup | "bonus", number>>;
}

/** Fragt das aktuelle Kontingent ab, ohne eine KI-Anfrage auszulösen. `null` bei Fehler. */
export async function fetchAiQuota(): Promise<AiQuota | null> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) return null;
    const res = await fetch(proxyUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
        apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "",
      },
      body: JSON.stringify({ action: "quota" }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { quota?: Partial<AiQuota> };
    const q = body.quota;
    if (!q) return null;
    return {
      tier: (q.tier as AiTier) ?? "free",
      unlimited: q.unlimited === true,
      used_month: Number(q.used_month ?? 0),
      monthly_limit: q.monthly_limit ?? null,
      monthly_remaining: q.monthly_remaining ?? null,
      monthly_resets_at: q.monthly_resets_at ?? null,
      credits: q.credits ?? {},
    };
  } catch (err) {
    console.warn("[Gemini] Kontingent-Abfrage fehlgeschlagen:", err);
    return null;
  }
}
