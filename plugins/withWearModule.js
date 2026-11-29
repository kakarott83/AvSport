/**
 * Config plugin: hängt die Wear-OS-App (Verzeichnis `wear/` im Repo-Root) als
 * Gradle-Projekt `:wear` in das generierte android/settings.gradle ein.
 *
 * android/ ist gitignored (Continuous Native Generation) und wird bei jedem
 * `expo prebuild` / EAS Build neu erzeugt — ohne dieses Plugin wäre das Modul
 * nach dem nächsten Prebuild verschwunden.
 *
 * Bauen der Uhr-App:  cd android && ./gradlew :wear:assembleDebug
 * (EAS: Profil `wear` in eas.json, gradleCommand :wear:bundleRelease)
 */
const { withSettingsGradle, createRunOncePlugin } = require('@expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');

const TAG = 'avora-wear-module';
const INCLUDE = [
  "include ':wear'",
  "project(':wear').projectDir = new File(rootDir, '../wear')",
].join('\n');

function addWearModule(contents) {
  if (contents.includes("include ':wear'")) return contents;
  return mergeContents({
    src: contents,
    anchor: /^include ':app'$/m,
    offset: 1,
    comment: '//',
    tag: TAG,
    newSrc: INCLUDE,
  }).contents;
}

const withWearModule = (config) =>
  withSettingsGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('[withWearModule] expected a Groovy settings.gradle');
    }
    cfg.modResults.contents = addWearModule(cfg.modResults.contents);
    return cfg;
  });

module.exports = createRunOncePlugin(withWearModule, 'withWearModule', '1.0.0');
module.exports.addWearModule = addWearModule;
