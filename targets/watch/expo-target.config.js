/**
 * Apple-Watch-App von AvoraSport (SwiftUI). Wird nur mit AVORA_APPLE_WATCH=1
 * eingebunden, siehe app.config.js und docs/apple-watch.md.
 *
 * Gegenstück zur Wear-OS-App in wear/ — gleiche Funktionen, Datenaustausch
 * über WatchConnectivity (Handy-Seite: modules/wear-sync/ios).
 */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'watch',
  name: 'AvoraSportWatch',
  displayName: 'AvoraSport',
  bundleIdentifier: '.watchkitapp',
  deploymentTarget: '10.0',
  icon: '../../assets/images/icon.png',
  colors: {
    $accent: '#00E5FF',
  },
  frameworks: ['SwiftUI', 'WatchConnectivity'],
  // Kleines Logo oben auf jeder Seite (Image("logo"), Antippen → Startseite)
  images: {
    logo: '../../assets/images/Avora_Sport_Logo.png',
  },
});
