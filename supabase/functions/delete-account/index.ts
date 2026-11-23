/**
 * supabase/functions/delete-account
 *
 * Löscht das eigene Konto samt aller Daten. Der Nutzer wird ausschließlich aus
 * dem mitgeschickten JWT bestimmt — es gibt keinen Parameter für eine fremde
 * User-ID, ein Nutzer kann also nur sich selbst löschen.
 *
 * `auth.admin.deleteUser()` räumt dank der Fremdschlüssel mit
 * `on delete cascade` alle Tabellen in `public` mit auf (Migration
 * 20261118210000_user_data_cascade_delete.sql). Bewusst erhalten bleiben
 * anonymisiert: feedback, nutrition_cost_logs, exercise_pictograms,
 * admin_audit_log (dort wird user_id auf NULL gesetzt).
 *
 * Pflicht für den Store-Release: Apple-Review-Richtlinie 5.1.1(v) verlangt die
 * Löschung des Kontos in der App; DSGVO Art. 17 die der Daten.
 *
 * SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY injiziert
 * Supabase automatisch. verify_jwt bleibt an (Default).
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userErr } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: 'Nicht angemeldet.' }, 401);

  const admin = createClient(supabaseUrl, serviceKey);

  // Admins dürfen sich nicht selbst aus dem Panel aussperren.
  const { data: isAdmin } = await admin
    .from('admins')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (isAdmin) {
    return json({ error: 'Admin-Konten können nicht in der App gelöscht werden.' }, 403);
  }

  const { error: delErr } = await admin.auth.admin.deleteUser(user.id);
  if (delErr) {
    console.error('[delete-account] fehlgeschlagen', user.id, delErr);
    return json({ error: 'Löschen fehlgeschlagen: ' + delErr.message }, 500);
  }

  console.log('[delete-account] Konto gelöscht', user.id);
  return json({ ok: true });
});
