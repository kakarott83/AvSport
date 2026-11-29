/**
 * Reine Hilfsfunktionen für supabase/functions/watch-api (ohne Deno-/Netzwerk-
 * Abhängigkeiten, damit sie mit Jest testbar sind).
 */

/** Ohne 0/O/1/I/L — auf kleinen Uhr-Displays leicht zu verwechseln. */
export const PAIR_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const PAIR_CODE_LENGTH = 6;
export const PAIR_CODE_TTL_MS = 15 * 60 * 1000;
export const MAX_WATER_ML = 2000;

/** Zufälliger Kopplungscode aus `PAIR_CODE_ALPHABET` (bytes: Zufallsquelle). */
export function makePairCode(bytes: Uint8Array): string {
  let code = '';
  for (let i = 0; i < PAIR_CODE_LENGTH; i++) {
    code += PAIR_CODE_ALPHABET[bytes[i] % PAIR_CODE_ALPHABET.length];
  }
  return code;
}

/** Eingabe aus der App normalisieren (Leerzeichen, Kleinbuchstaben, Bindestrich). */
export function normalizePairCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const code = input.toUpperCase().replace(/[\s-]/g, '');
  if (code.length !== PAIR_CODE_LENGTH) return null;
  for (const ch of code) if (!PAIR_CODE_ALPHABET.includes(ch)) return null;
  return code;
}

export function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Beginn und Ende des lokalen Tages der Uhr in UTC.
 * tzOffsetMin = Abweichung der Uhrzeit von UTC in Minuten (MEZ: +60, MESZ: +120).
 */
export function localDayRange(now: Date, tzOffsetMin: number): { startIso: string; endIso: string } {
  const offset = Number.isFinite(tzOffsetMin) ? Math.max(-14 * 60, Math.min(14 * 60, Math.round(tzOffsetMin))) : 0;
  const localMs = now.getTime() + offset * 60_000;
  const local = new Date(localMs);
  const localMidnightUtcMs = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const startMs = localMidnightUtcMs - offset * 60_000;
  return {
    startIso: new Date(startMs).toISOString(),
    endIso: new Date(startMs + 24 * 60 * 60 * 1000).toISOString(),
  };
}

export function parseWaterMl(value: unknown): number | null {
  const ml = Math.round(Number(value));
  return Number.isFinite(ml) && ml > 0 && ml <= MAX_WATER_ML ? ml : null;
}

export function cleanDeviceName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.replace(/[^\p{L}\p{N} ._()+-]/gu, '').trim().slice(0, 60);
  return name || null;
}

// ── Training von der Uhr ──────────────────────────────────────────────────────

/** MET-Werte wie lib/calorieBurn.ts (WORKOUT_MET) — Test prüft Gleichstand. */
export const WATCH_WORKOUT_MET = { strength: 5.0, circuit: 7.0 } as const;
const DEFAULT_WEIGHT_KG = 70;

/** Gleiche Formel wie estimateWorkoutKcal in lib/calorieBurn.ts. */
export function estimateKcal(
  seconds: number,
  weightKg: number | null | undefined,
  circuit: boolean,
  intensityFactor: number | null | undefined,
): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  const kg = weightKg != null && weightKg > 0 ? weightKg : DEFAULT_WEIGHT_KG;
  const met = circuit ? WATCH_WORKOUT_MET.circuit : WATCH_WORKOUT_MET.strength;
  const factor = intensityFactor != null && intensityFactor > 0 ? intensityFactor : 1;
  return Math.max(0, Math.round(((met * 3.5 * kg) / 200) * (seconds / 60) * factor));
}

/** Zahl in [min, max] runden, sonst null. */
export function boundedInt(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

export function boundedNumber(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : null;
}

/** Kurze Texte für die Uhr (Speicher ist knapp). */
export function short(value: unknown, max = 40): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
