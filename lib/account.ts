/**
 * lib/account.ts
 *
 * Konto-Löschung („Profil → Konto löschen"). Ruft die Edge Function
 * `delete-account` auf, die den Nutzer aus dem JWT bestimmt und ihn samt aller
 * Daten löscht (Fremdschlüssel mit `on delete cascade`). Danach ist die Session
 * ungültig — deshalb lokal aufräumen und abmelden.
 *
 * Pflicht für den Store-Release (Apple-Review 5.1.1(v), DSGVO Art. 17).
 */

import { clearCredentials } from '@/lib/credentialStore';
import { t } from '@/lib/i18n';
import { supabase } from '@/services/supabaseClient';

export type DeleteAccountResult = { ok: true } | { ok: false; message: string };

/** Fehlertext aus dem Response-Body holen (bei non-2xx ist `data` null). */
async function readErrorMessage(error: unknown): Promise<string> {
  const context = (error as { context?: Response }).context;
  if (!context || typeof context.json !== 'function') return '';
  try {
    const body = await context.json();
    return typeof body?.error === 'string' ? body.error : '';
  } catch {
    return '';
  }
}

export async function deleteAccount(): Promise<DeleteAccountResult> {
  const { data, error } = await supabase.functions.invoke('delete-account', {
    body: {},
  });

  if (error) {
    const message = await readErrorMessage(error);
    return { ok: false, message: message || t('domain.account.deleteFailed') };
  }
  if (!data || typeof data !== 'object' || !('ok' in data) || !data.ok) {
    return {
      ok: false,
      message: (data as { error?: string })?.error ?? t('domain.account.deleteFailed'),
    };
  }

  await clearCredentials();
  // scope 'local': der Nutzer ist server-seitig schon weg, ein globales
  // signOut() würde mit dem ungültigen Token in einen Fehler laufen. Lokal
  // räumt es die Session auf, danach leitet (app)/_layout.tsx zum Login.
  await supabase.auth.signOut({ scope: 'local' });
  return { ok: true };
}
