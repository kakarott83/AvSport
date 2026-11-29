import { WORKOUT_MET, estimateWorkoutKcal } from '../../../lib/calorieBurn';
import {
  PAIR_CODE_ALPHABET,
  WATCH_WORKOUT_MET,
  boundedInt,
  boundedNumber,
  estimateKcal,
  short,
  cleanDeviceName,
  localDayRange,
  makePairCode,
  normalizePairCode,
  parseWaterMl,
  toBase64Url,
} from './logic';

describe('watch-api logic', () => {
  it('erzeugt 6-stellige Codes nur aus gut lesbaren Zeichen', () => {
    const code = makePairCode(new Uint8Array([0, 1, 2, 30, 31, 255, 7, 9]));
    expect(code).toHaveLength(6);
    for (const ch of code) expect(PAIR_CODE_ALPHABET).toContain(ch);
    expect(code).not.toMatch(/[01OIL]/);
  });

  it('normalisiert Eingaben aus der App', () => {
    expect(normalizePairCode(' k7m-4qx ')).toBe('K7M4QX');
    expect(normalizePairCode('K7M4Q')).toBeNull();
    expect(normalizePairCode('K7M4Q0')).toBeNull(); // 0 gibt es nicht
    expect(normalizePairCode(123456)).toBeNull();
  });

  it('kodiert Tokens URL-sicher', () => {
    expect(toBase64Url(new Uint8Array([251, 255, 254]))).toBe('-__-');
  });

  it('berechnet den lokalen Tag der Uhr in UTC', () => {
    // 28.11. 23:30 UTC = 29.11. 00:30 MEZ → Tag 29.11. in Berlin
    const now = new Date('2026-11-28T23:30:00Z');
    expect(localDayRange(now, 60)).toEqual({
      startIso: '2026-11-28T23:00:00.000Z',
      endIso: '2026-11-29T23:00:00.000Z',
    });
    expect(localDayRange(now, 0).startIso).toBe('2026-11-28T00:00:00.000Z');
  });

  it('prüft Wassermengen', () => {
    expect(parseWaterMl(250)).toBe(250);
    expect(parseWaterMl('500')).toBe(500);
    expect(parseWaterMl(0)).toBeNull();
    expect(parseWaterMl(5000)).toBeNull();
  });

  it('säubert Gerätenamen', () => {
    expect(cleanDeviceName('Venu 2 <script>')).toBe('Venu 2 script');
    expect(cleanDeviceName('')).toBeNull();
  });

  it('rechnet kcal exakt wie die App (lib/calorieBurn.ts)', () => {
    expect(WATCH_WORKOUT_MET).toEqual(WORKOUT_MET);
    for (const [sec, kg, circuit, f] of [[90, 80, false, 1], [300, null, true, 1.2], [45, 62.5, false, null], [0, 80, true, 1]] as const) {
      expect(estimateKcal(sec, kg, circuit, f)).toBe(estimateWorkoutKcal(sec, kg, circuit ? 'circuit' : 'strength', f));
    }
  });

  it('prüft Zahlen und kürzt Texte', () => {
    expect(boundedInt('12', 0, 1000)).toBe(12);
    expect(boundedInt(-1, 0, 1000)).toBeNull();
    expect(boundedInt(null, 0, 10)).toBeNull();
    expect(boundedNumber(42.55, 0, 1000)).toBe(42.6);
    expect(short('  Bankdrücken mit sehr langem Namen, der nicht auf die Uhr passt ', 20)).toBe('Bankdrücken mit sehr');
  });
});
