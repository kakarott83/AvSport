const { addWearModule } = require('./withWearModule');

const SETTINGS = [
  "rootProject.name = 'AvoraSport'",
  '',
  "include ':app'",
  'includeBuild(expoAutolinking.reactNativeGradlePlugin)',
  '',
].join('\n');

describe('withWearModule', () => {
  it('hängt :wear direkt nach :app ein', () => {
    const out = addWearModule(SETTINGS);
    expect(out).toContain("include ':wear'");
    expect(out).toContain("project(':wear').projectDir = new File(rootDir, '../wear')");
    expect(out.indexOf("include ':app'")).toBeLessThan(out.indexOf("include ':wear'"));
  });

  it('ist idempotent (mehrfaches Prebuild)', () => {
    const once = addWearModule(SETTINGS);
    expect(addWearModule(once)).toBe(once);
    expect(once.match(/include ':wear'/g)).toHaveLength(1);
  });
});
