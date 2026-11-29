/**
 * Profil → Smartwatch → Garmin: Uhr per Code koppeln, gekoppelte Uhren
 * anzeigen und entfernen. Siehe lib/garmin.ts und docs/garmin.md.
 */
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import {
  claimGarminCode,
  listGarminDevices,
  removeGarminDevice,
  type GarminDevice,
} from '@/lib/garmin';
import { useTranslation } from '@/lib/i18n';

type Props = {
  /** Nach erfolgreichem Koppeln (z. B. um Ziele sofort hochzuladen). */
  onPaired?: () => void;
  /** Code-Feld fokussiert — der Screen scrollt es über die Tastatur. */
  onInputFocus?: () => void;
};

export function GarminConnect({ onPaired, onInputFocus }: Props) {
  const { t, locale } = useTranslation();
  const [devices, setDevices] = useState<GarminDevice[] | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const reload = useCallback(async () => {
    setDevices(await listGarminDevices());
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  async function claim() {
    setBusy(true);
    setMessage(null);
    const result = await claimGarminCode(code);
    setBusy(false);
    if (result.ok) {
      setCode('');
      setMessage({ text: t('garmin.paired', { name: result.deviceName ?? 'Garmin' }), ok: true });
      onPaired?.();
      void reload();
    } else {
      setMessage({
        text: result.reason === 'invalid_code' ? t('garmin.invalidCode') : t('garmin.networkError'),
        ok: false,
      });
    }
  }

  function confirmRemove(device: GarminDevice) {
    Alert.alert(
      t('garmin.removeTitle', { name: device.device_name ?? 'Garmin' }),
      t('garmin.removeHint'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('garmin.remove'),
          style: 'destructive',
          onPress: async () => {
            if (await removeGarminDevice(device.id)) void reload();
          },
        },
      ],
    );
  }

  const cleanCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '');

  return (
    <View>
      {devices === null ? (
        <ActivityIndicator color="#00E5FF" style={{ marginVertical: 12 }} />
      ) : devices.length > 0 ? (
        <View style={styles.list}>
          {devices.map((d) => (
            <View key={d.id} style={styles.device}>
              <MaterialIcons name="watch" size={20} color="#00E5FF" />
              <View style={{ flex: 1 }}>
                <Text style={styles.deviceName}>{d.device_name ?? 'Garmin'}</Text>
                <Text style={styles.deviceSub}>
                  {d.last_seen_at
                    ? t('garmin.lastSeen', { time: new Date(d.last_seen_at).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }) })
                    : t('garmin.connected')}
                </Text>
              </View>
              <TouchableOpacity onPress={() => confirmRemove(d)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <MaterialIcons name="link-off" size={20} color="#888" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : null}

      <Text style={styles.stepsTitle}>{devices && devices.length > 0 ? t('garmin.addAnother') : t('garmin.howTo')}</Text>
      <Text style={styles.step}>1. {t('garmin.step1')}</Text>
      <Text style={styles.step}>2. {t('garmin.step2')}</Text>
      <Text style={styles.step}>3. {t('garmin.step3')}</Text>

      <View style={styles.codeRow}>
        <TextInput
          style={styles.codeInput}
          value={code}
          onChangeText={(v) => setCode(v.toUpperCase().slice(0, 8))}
          placeholder="K7M4QX"
          placeholderTextColor="#444"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={8}
          onSubmitEditing={claim}
          onFocus={onInputFocus}
        />
        <TouchableOpacity
          style={[styles.claimBtn, (cleanCode.length !== 6 || busy) && styles.disabled]}
          onPress={claim}
          disabled={cleanCode.length !== 6 || busy}
          activeOpacity={0.8}
        >
          {busy ? <ActivityIndicator color="#121212" /> : <Text style={styles.claimText}>{t('garmin.connect')}</Text>}
        </TouchableOpacity>
      </View>

      {message && <Text style={[styles.message, { color: message.ok ? '#4caf50' : '#FF5252' }]}>{message.text}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  list:       { gap: 8, marginBottom: 12, marginTop: 4 },
  device:     { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#2a2a2a', borderRadius: 10, padding: 12 },
  deviceName: { color: '#fff', fontSize: 14, fontWeight: '600' },
  deviceSub:  { color: '#888', fontSize: 11, marginTop: 2 },
  stepsTitle: { color: '#ccc', fontSize: 14, fontWeight: '700', marginTop: 8, marginBottom: 6 },
  step:       { color: '#aaa', fontSize: 13, lineHeight: 19, marginBottom: 2 },
  codeRow:    { flexDirection: 'row', gap: 10, marginTop: 12 },
  codeInput:  { flex: 1, backgroundColor: '#2a2a2a', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: 4, borderWidth: 1, borderColor: '#333' },
  claimBtn:   { backgroundColor: '#00E5FF', borderRadius: 10, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  claimText:  { color: '#121212', fontSize: 15, fontWeight: '800' },
  disabled:   { opacity: 0.4 },
  message:    { fontSize: 13, marginTop: 10 },
});
