jest.mock('@/services/supabaseClient', () => ({
  supabase: {
    auth: { signOut: jest.fn() },
    functions: { invoke: jest.fn() },
  },
}));

jest.mock('@/lib/credentialStore', () => ({
  clearCredentials: jest.fn(),
}));

import { clearCredentials } from '@/lib/credentialStore';
import { supabase } from '@/services/supabaseClient';
import { deleteAccount } from './account';

const invoke = supabase.functions.invoke as unknown as jest.Mock;
const signOut = supabase.auth.signOut as unknown as jest.Mock;
const clearCreds = clearCredentials as unknown as jest.Mock;

/** Non-2xx: supabase-js liefert data=null, der Body steckt in error.context. */
function httpError(body: unknown) {
  return {
    data: null,
    error: { context: { json: () => Promise.resolve(body) } },
  };
}

beforeEach(() => jest.resetAllMocks());

describe('deleteAccount', () => {
  it('räumt lokal auf und meldet sich nur lokal ab', async () => {
    invoke.mockResolvedValue({ data: { ok: true }, error: null });

    await expect(deleteAccount()).resolves.toEqual({ ok: true });

    expect(clearCreds).toHaveBeenCalled();
    // Global würde mit dem schon gelöschten Nutzer in einen Fehler laufen.
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('gibt die Meldung der Function aus dem Response-Body zurück', async () => {
    invoke.mockResolvedValue(httpError({ error: 'Admin-Konten können nicht gelöscht werden.' }));

    await expect(deleteAccount()).resolves.toEqual({
      ok: false,
      message: 'Admin-Konten können nicht gelöscht werden.',
    });
    expect(signOut).not.toHaveBeenCalled();
  });

  it('fällt auf einen allgemeinen Text zurück, wenn der Body unlesbar ist', async () => {
    invoke.mockResolvedValue({
      data: null,
      error: { context: { json: () => Promise.reject(new Error('kein JSON')) } },
    });

    const result = await deleteAccount();
    expect(result.ok).toBe(false);
    expect((result as { message: string }).message).toBeTruthy();
    expect(signOut).not.toHaveBeenCalled();
  });

  it('meldet sich nicht ab, wenn die Antwort kein ok enthält', async () => {
    invoke.mockResolvedValue({ data: {}, error: null });

    await expect(deleteAccount()).resolves.toMatchObject({ ok: false });
    expect(clearCreds).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });
});
