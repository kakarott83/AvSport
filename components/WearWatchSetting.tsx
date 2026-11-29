/**
 * Profil → Geräte: Smartwatch an-/ausschalten — Wear OS (Android) bzw. Apple
 * Watch (iOS, nur in Builds mit Watch-App, siehe modules/wear-sync).
 *
 * Pro Gerät gespeichert (lib/wearSync.ts), Standard aus. Zeigt, ob eine Uhr
 * verbunden ist und ob AvoraSport darauf installiert ist; fehlt die App,
 * führt ein Link zum Play-Store-Eintrag (dort lässt sie sich auf die Uhr installieren).
 */
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Platform, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';

import { useTranslation } from '@/lib/i18n';
import { isWearEnabled, setWearEnabled } from '@/lib/wearSync';
import { getWatchStatus, isWearSyncAvailable, type WatchInfo } from '@/modules/wear-sync';

const PLAY_STORE_URL = 'market://details?id=com.avorasport.app';
const PLAY_STORE_WEB_URL = 'https://play.google.com/store/apps/details?id=com.avorasport.app';

export function WearWatchSetting() {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(false);
  const [watches, setWatches] = useState<WatchInfo[] | null>(null); // null = wird geladen
  const [busy, setBusy] = useState(false);

  const refreshStatus = useCallback(async () => {
    setWatches(null);
    setWatches(await getWatchStatus());
  }, []);

  useEffect(() => {
    void isWearEnabled().then(setEnabled);
    void refreshStatus();
    // Zurück aus den Uhr-/Play-Store-Einstellungen → Status neu prüfen
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshStatus();
    });
    return () => sub.remove();
  }, [refreshStatus]);

  if (!isWearSyncAvailable) return null;

  async function toggle(value: boolean) {
    setBusy(true);
    setEnabled(value);
    try {
      await setWearEnabled(value);
    } finally {
      setBusy(false);
    }
    void refreshStatus();
  }

  const withApp = watches?.find((w) => w.appInstalled);
  const firstWatch = watches?.[0];

  let status: string;
  let statusColor = '#555';
  if (!enabled) {
    status = t('profile.devices.watchOff');
  } else if (watches === null) {
    status = t('profile.devices.watchChecking');
  } else if (withApp) {
    status = t('profile.devices.watchConnected', { name: withApp.name });
    statusColor = '#00E5FF';
  } else if (firstWatch) {
    status = t('profile.devices.watchNoApp', { name: firstWatch.name });
    statusColor = '#FF9100';
  } else {
    status = t('profile.devices.watchNone');
    statusColor = '#FF9100';
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.toggleRow}>
        <View style={styles.labelGroup}>
          <Text style={styles.label}>
            ⌚ {Platform.OS === 'ios' ? t('profile.devices.watchIos') : t('profile.devices.watch')}
          </Text>
          <View style={styles.statusRow}>
            {enabled && watches === null && <ActivityIndicator size="small" color="#555" />}
            <Text style={[styles.sub, { color: statusColor }]}>{status}</Text>
          </View>
        </View>
        <Switch
          value={enabled}
          onValueChange={toggle}
          disabled={busy}
          trackColor={{ false: '#2a2a2a', true: '#0a3a3a' }}
          thumbColor={enabled ? '#00E5FF' : '#555'}
        />
      </View>

      <Text style={styles.hint}>{t('profile.devices.watchHint')}</Text>

      {enabled && watches !== null && !withApp && (
        <View style={styles.actions}>
          {firstWatch && Platform.OS === 'ios' && (
            <Text style={styles.hint}>{t('profile.devices.watchInstallIos')}</Text>
          )}
          {firstWatch && Platform.OS === 'android' && (
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => Linking.openURL(PLAY_STORE_URL).catch(() => Linking.openURL(PLAY_STORE_WEB_URL))}
              activeOpacity={0.7}
            >
              <MaterialIcons name="shop" size={16} color="#00E5FF" />
              <Text style={styles.actionText}>{t('profile.devices.watchInstall')}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.actionBtn} onPress={refreshStatus} activeOpacity={0.7}>
            <MaterialIcons name="refresh" size={16} color="#00E5FF" />
            <Text style={styles.actionText}>{t('profile.devices.watchRecheck')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper:    { marginTop: 12 },
  toggleRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#2a2a2a', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: '#333' },
  labelGroup: { gap: 2, flex: 1, paddingRight: 12 },
  label:      { color: '#aaa', fontSize: 14, fontWeight: '600' },
  statusRow:  { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sub:        { fontSize: 11, flexShrink: 1 },
  hint:       { color: '#666', fontSize: 12, lineHeight: 17, marginTop: 8 },
  actions:    { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 8 },
  actionBtn:  { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  actionText: { color: '#00E5FF', fontSize: 13, fontWeight: '600' },
});
