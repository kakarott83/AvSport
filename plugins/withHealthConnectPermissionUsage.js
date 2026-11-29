/**
 * Config plugin: Health-Connect-Berechtigungen unter Android 14+ anfragbar machen.
 *
 * Ab Android 14 (API 34) ist Health Connect Teil des Systems. Der
 * Berechtigungsdialog öffnet sich dort nur, wenn die App eine Activity für
 * `android.intent.action.VIEW_PERMISSION_USAGE` mit der Kategorie
 * `android.intent.category.HEALTH_PERMISSIONS` deklariert (Datenschutz-
 * erklärung zu den Gesundheitsdaten). Fehlt sie, schließt sich der Dialog sofort
 * wieder, alle Berechtigungen bleiben verweigert — „Fitness-Daten teilen“ ließ
 * sich so z. B. auf dem Pixel 9 (Android 17) nicht einschalten.
 *
 * react-native-health-connect trägt nur den Android-13-Filter
 * (androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE) ein; dieses Plugin ergänzt
 * den Android-14+-Eintrag als activity-alias auf die MainActivity.
 * Siehe https://developer.android.com/health-and-fitness/guides/health-connect/develop/get-started
 */
const { withAndroidManifest, createRunOncePlugin } = require('@expo/config-plugins');

const ALIAS_NAME = 'ViewPermissionUsageActivity';

function addPermissionUsageAlias(manifest) {
  const app = manifest.manifest.application?.[0];
  if (!app) throw new Error('[withHealthConnectPermissionUsage] <application> fehlt im Manifest');

  app['activity-alias'] = app['activity-alias'] ?? [];
  const exists = app['activity-alias'].some((a) => a.$?.['android:name'] === ALIAS_NAME);
  if (exists) return manifest;

  app['activity-alias'].push({
    $: {
      'android:name': ALIAS_NAME,
      'android:exported': 'true',
      'android:targetActivity': '.MainActivity',
      'android:permission': 'android.permission.START_VIEW_PERMISSION_USAGE',
    },
    'intent-filter': [
      {
        action: [{ $: { 'android:name': 'android.intent.action.VIEW_PERMISSION_USAGE' } }],
        category: [{ $: { 'android:name': 'android.intent.category.HEALTH_PERMISSIONS' } }],
      },
    ],
  });
  return manifest;
}

const withHealthConnectPermissionUsage = (config) =>
  withAndroidManifest(config, (cfg) => {
    cfg.modResults = addPermissionUsageAlias(cfg.modResults);
    return cfg;
  });

module.exports = createRunOncePlugin(withHealthConnectPermissionUsage, 'withHealthConnectPermissionUsage', '1.0.0');
module.exports.addPermissionUsageAlias = addPermissionUsageAlias;
