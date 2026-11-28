const { addPermissionUsageAlias } = require('./withHealthConnectPermissionUsage');

const manifest = () => ({
  manifest: { application: [{ activity: [{ $: { 'android:name': '.MainActivity' } }] }] },
});

describe('withHealthConnectPermissionUsage', () => {
  it('ergänzt den Android-14+-Eintrag für Health Connect', () => {
    const out = addPermissionUsageAlias(manifest());
    const alias = out.manifest.application[0]['activity-alias'][0];
    expect(alias.$['android:targetActivity']).toBe('.MainActivity');
    expect(alias.$['android:permission']).toBe('android.permission.START_VIEW_PERMISSION_USAGE');
    expect(alias['intent-filter'][0].action[0].$['android:name']).toBe('android.intent.action.VIEW_PERMISSION_USAGE');
    expect(alias['intent-filter'][0].category[0].$['android:name']).toBe('android.intent.category.HEALTH_PERMISSIONS');
  });

  it('ist idempotent', () => {
    const once = addPermissionUsageAlias(manifest());
    const twice = addPermissionUsageAlias(once);
    expect(twice.manifest.application[0]['activity-alias']).toHaveLength(1);
  });
});
