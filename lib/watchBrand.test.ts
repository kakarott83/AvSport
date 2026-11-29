jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));

import { isWatchBrand, suggestedBrand, watchBrandsForPlatform } from './watchBrand';

describe('watchBrand', () => {
  it('bietet auf dem iPhone Apple Watch, aber kein Wear OS an', () => {
    const ios = watchBrandsForPlatform('ios');
    expect(ios).toContain('apple');
    expect(ios).not.toContain('wearos');
    expect(ios).toContain('garmin');
    expect(ios[ios.length - 1]).toBe('none');
  });

  it('bietet auf Android Wear OS, aber keine Apple Watch an', () => {
    const android = watchBrandsForPlatform('android');
    expect(android).toContain('wearos');
    expect(android).not.toContain('apple');
  });

  it('schlägt die zur Plattform passende erkannte Uhr vor', () => {
    expect(suggestedBrand('ios')).toBe('apple');
    expect(suggestedBrand('android')).toBe('wearos');
  });

  it('akzeptiert nur Werte, die auch der DB-Check erlaubt', () => {
    expect(isWatchBrand('garmin')).toBe(true);
    expect(isWatchBrand('tizen')).toBe(false);
    expect(isWatchBrand(null)).toBe(false);
  });
});
