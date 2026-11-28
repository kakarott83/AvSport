/**
 * Profil → Geräte: Zeile „Smartwatch“ mit der gewählten Uhr, öffnet die
 * Auswahl (app/(app)/smartwatch.tsx).
 */
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { useTranslation } from '@/lib/i18n';
import { loadWatchBrand, type WatchBrand } from '@/lib/watchBrand';
import { isWearEnabled } from '@/lib/wearSync';

export function SmartwatchRow() {
  const { t } = useTranslation();
  const [brand, setBrand] = useState<WatchBrand | null>(null);
  const [connected, setConnected] = useState(false);

  // Nach Rückkehr von der Auswahl neu laden
  useFocusEffect(
    useCallback(() => {
      void loadWatchBrand().then(setBrand);
      void isWearEnabled().then(setConnected);
    }, []),
  );

  const label = brand ? t(`smartwatch.brands.${brand}`) : t('smartwatch.notSelected');
  const showConnected = connected && (brand === 'apple' || brand === 'wearos');

  return (
    <TouchableOpacity style={styles.row} onPress={() => router.push('/smartwatch')} activeOpacity={0.7}>
      <View style={styles.labelGroup}>
        <Text style={styles.label}>⌚ {t('smartwatch.rowTitle')}</Text>
        <Text style={[styles.sub, showConnected && styles.subActive]}>
          {showConnected ? `${label} · ${t('profile.devices.watchConnectedShort')}` : label}
        </Text>
      </View>
      <MaterialIcons name="chevron-right" size={20} color="#555" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row:        { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#2a2a2a', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: '#333' },
  labelGroup: { gap: 2, flex: 1 },
  label:      { color: '#aaa', fontSize: 14, fontWeight: '600' },
  sub:        { color: '#555', fontSize: 11 },
  subActive:  { color: '#00E5FF' },
});
