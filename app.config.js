/**
 * Dynamische Ergänzungen zu app.json.
 *
 * Apple-Watch-App (targets/watch) — vorerst nur mit AVORA_APPLE_WATCH=1:
 * Das Watch-Target braucht eine eigene App-ID (com.avorasport.app.watchkitapp)
 * und ein eigenes Provisioning Profile. Solange das nicht im Apple-Portal und in
 * .github/workflows/ios-testflight.yml eingerichtet ist, würde es den
 * TestFlight-Build brechen (der Workflow signiert alle Targets mit
 * „AvoraSportApp“). Ohne die Variable baut iOS exakt wie bisher.
 * Details: docs/apple-watch.md
 */
module.exports = ({ config }) => {
  if (process.env.AVORA_APPLE_WATCH !== '1') return config;

  return {
    ...config,
    ios: {
      ...config.ios,
      appleTeamId: config.ios?.appleTeamId ?? 'XN3WF5LR9U',
    },
    plugins: [...(config.plugins ?? []), ['@bacons/apple-targets', { match: 'watch' }]],
  };
};
