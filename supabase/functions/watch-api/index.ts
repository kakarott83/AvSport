/**
 * supabase/functions/watch-api
 *
 * Schnittstelle für Uhren ohne eigene Handy-Brücke — zuerst die Garmin-
 * Connect-IQ-App (garmin/). Garmin Connect auf dem Handy leitet die Anfragen
 * der Uhr nur weiter; die AvoraSport-App muss dafür nicht laufen.
 *
 * Kopplung (Device-Code-Verfahren):
 *   1. Uhr:  { action: 'pair_start', deviceName? }       → { token, code, expiresIn }
 *            Token bleibt geheim auf der Uhr, der Code wird angezeigt.
 *   2. App:  { action: 'pair_claim', code } + User-JWT    → { ok, deviceName }
 *   3. Uhr:  Anfragen mit Header X-Watch-Token: <token>
 *
 * Uhr-Aktionen (X-Watch-Token):
 *   { action: 'summary', tzOffsetMin }        → { paired, code?, kcalEaten, kcalGoal, waterMl, waterGoalMl }
 *   { action: 'water_add', ml, tzOffsetMin }  → wie summary, nach dem Eintrag
 *
 * Entkoppeln: die App löscht die Zeile in watch_links (RLS); danach antwortet
 * die Funktion der Uhr mit 401 → die Uhr startet die Kopplung neu.
 *
 * verify_jwt ist AUS (die Uhr hat kein Supabase-Login) — pair_claim prüft den
 * User-JWT selbst. Tabellen: Migration 20261128200000_watch_links.sql.
 */

import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';

import {
  PAIR_CODE_TTL_MS,
  cleanDeviceName,
  localDayRange,
  makePairCode,
  normalizePairCode,
  parseWaterMl,
  toBase64Url,
} from './logic.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-watch-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

type Link = { id: string; user_id: string | null; pair_code: string | null; pair_expires_at: string | null };

async function summary(admin: SupabaseClient, userId: string, tzOffsetMin: number) {
  const { startIso, endIso } = localDayRange(new Date(), tzOffsetMin);
  const [food, water, goals] = await Promise.all([
    admin.from('food_logs').select('calories').eq('user_id', userId).gte('created_at', startIso).lt('created_at', endIso),
    admin.from('water_intakes').select('ml').eq('user_id', userId).gte('created_at', startIso).lt('created_at', endIso),
    admin.from('watch_goals').select('kcal_goal, water_goal_ml').eq('user_id', userId).maybeSingle(),
  ]);
  if (food.error || water.error) throw food.error ?? water.error;
  return {
    paired: true,
    kcalEaten: Math.round((food.data ?? []).reduce((s, r: { calories: number | null }) => s + (r.calories ?? 0), 0)),
    kcalGoal: goals.data?.kcal_goal ?? 0,
    waterMl: (water.data ?? []).reduce((s, r: { ml: number | null }) => s + (r.ml ?? 0), 0),
    waterGoalMl: goals.data?.water_goal_ml ?? 0,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(supabaseUrl, serviceKey);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Ungültiger Request-Body.' }, 400);
  }
  const action = body.action;
  const tzOffsetMin = Number(body.tzOffsetMin ?? 0);

  try {
    // ── 1. Uhr startet die Kopplung ─────────────────────────────────────────
    if (action === 'pair_start') {
      const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
      const tokenHash = await sha256Hex(token);
      const expiresAt = new Date(Date.now() + PAIR_CODE_TTL_MS).toISOString();

      // Alte, nie eingelöste Codes aufräumen
      await admin.from('watch_links').delete().is('user_id', null).lt('pair_expires_at', new Date().toISOString());

      for (let attempt = 0; attempt < 5; attempt++) {
        const code = makePairCode(crypto.getRandomValues(new Uint8Array(8)));
        const { error } = await admin.from('watch_links').insert({
          platform: 'garmin',
          token_hash: tokenHash,
          pair_code: code,
          pair_expires_at: expiresAt,
          device_name: cleanDeviceName(body.deviceName),
        });
        if (!error) return json({ token, code, expiresIn: Math.round(PAIR_CODE_TTL_MS / 1000) });
        if (error.code !== '23505') throw error; // 23505 = Code schon vergeben → neuer Versuch
      }
      return json({ error: 'Kein freier Code, bitte erneut versuchen.' }, 503);
    }

    // ── 2. App löst den Code ein ────────────────────────────────────────────
    if (action === 'pair_claim') {
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
      });
      const { data: { user } } = await userClient.auth.getUser();
      if (!user) return json({ error: 'Nicht angemeldet.', code: 'unauthenticated' }, 401);

      const code = normalizePairCode(body.code);
      if (!code) return json({ error: 'Ungültiger Code.', code: 'invalid_code' }, 400);

      const { data: link } = await admin
        .from('watch_links')
        .select('id, user_id, pair_expires_at, device_name')
        .eq('pair_code', code)
        .maybeSingle();
      if (!link || link.user_id || !link.pair_expires_at || new Date(link.pair_expires_at) < new Date()) {
        return json({ error: 'Code unbekannt oder abgelaufen.', code: 'invalid_code' }, 404);
      }
      const { error } = await admin
        .from('watch_links')
        .update({ user_id: user.id, pair_code: null, pair_expires_at: null, claimed_at: new Date().toISOString() })
        .eq('id', link.id)
        .is('user_id', null);
      if (error) throw error;
      return json({ ok: true, deviceName: link.device_name });
    }

    // ── 3. Uhr-Anfragen mit Token ───────────────────────────────────────────
    const token = req.headers.get('X-Watch-Token') ?? '';
    if (token.length < 20) return json({ error: 'Token fehlt.', code: 'unauthorized' }, 401);
    const { data: link } = await admin
      .from('watch_links')
      .select('id, user_id, pair_code, pair_expires_at')
      .eq('token_hash', await sha256Hex(token))
      .maybeSingle<Link>();
    if (!link) return json({ error: 'Uhr nicht gekoppelt.', code: 'unauthorized' }, 401);

    if (!link.user_id) {
      const expired = !link.pair_expires_at || new Date(link.pair_expires_at) < new Date();
      if (expired) return json({ error: 'Code abgelaufen.', code: 'unauthorized' }, 401);
      return json({ paired: false, code: link.pair_code });
    }

    void admin.from('watch_links').update({ last_seen_at: new Date().toISOString() }).eq('id', link.id);

    if (action === 'summary') {
      return json(await summary(admin, link.user_id, tzOffsetMin));
    }

    if (action === 'water_add') {
      const ml = parseWaterMl(body.ml);
      if (!ml) return json({ error: 'Ungültige Menge.' }, 400);
      const { error } = await admin.from('water_intakes').insert({ user_id: link.user_id, ml });
      if (error) throw error;
      return json(await summary(admin, link.user_id, tzOffsetMin));
    }

    return json({ error: 'Unbekannte Aktion.' }, 400);
  } catch (err) {
    console.error('[watch-api]', action, err);
    return json({ error: 'Serverfehler.' }, 500);
  }
});
