/**
 * app/(app)/smartwatch.tsx — Profil → Geräte → Smartwatch
 *
 * Auswahl der eigenen Uhr (profiles.watch_brand). Für Apple Watch / Wear OS
 * folgt darunter die direkte Anbindung (WearWatchSetting); für alle anderen
 * Marken ein Hinweis, wie Daten über Apple Health / Health Connect ankommen.
 * Erkennt die App eine verbundene Uhr, ist die passende Marke vorausgewählt.
 */
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { GarminConnect } from '@/components/GarminConnect';
import { WearWatchSetting } from '@/components/WearWatchSetting';
import { useTranslation } from '@/lib/i18n';
import {
  NATIVE_WATCH_BRANDS,
  loadWatchBrand,
  saveWatchBrand,
  suggestedBrand,
  watchBrandsForPlatform,
  type WatchBrand,
} from '@/lib/watchBrand';
import { isWearEnabled, setWearEnabled } from '@/lib/wearSync';
import { getWatchStatus, isWearSyncAvailable } from '@/modules/wear-sync';

/** Uhren, deren AvoraSport-App noch in der Beta-Phase ist (Garmin ist fertig). */
const BETA_BRANDS: WatchBrand[] = ['apple', 'wearos'];

const BRAND_ICONS: Record<WatchBrand, React.ComponentProps<typeof MaterialIcons>['name']> = {
  apple: 'watch',
  wearos: 'watch',
  garmin: 'watch',
  fitbit: 'watch',
  huawei: 'watch',
  amazfit: 'watch',
  polar: 'watch',
  other: 'devices-other',
  none: 'do-not-disturb-alt',
};

export default function SmartwatchScreen() {
  const { t } = useTranslation();
  const [brand, setBrand] = useState<WatchBrand | null>(null);
  const [loading, setLoading] = useState(true);
  const [detectedName, setDetectedName] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const [saved, watches] = await Promise.all([loadWatchBrand(), getWatchStatus()]);
      const detected = watches[0]?.name ?? null;
      setDetectedName(detected);
      if (saved) {
        setBrand(saved);
      } else if (detected) {
        // Erkannte Uhr direkt übernehmen — spart dem Nutzer einen Tipp
        const suggestion = suggestedBrand();
        setBrand(suggestion);
        void saveWatchBrand(suggestion);
      }
      setLoading(false);
    })();
  }, []);

  async function select(next: WatchBrand) {
    if (next === brand) return;
    const previous = brand;
    setBrand(next);
    setError('');
    if (!(await saveWatchBrand(next))) {
      setBrand(previous);
      setError(t('smartwatch.saveFailed'));
      return;
    }
    // Andere Uhr gewählt → direkte Anbindung abschalten (löscht die Daten auf der alten Uhr)
    if (!NATIVE_WATCH_BRANDS.includes(next) && (await isWearEnabled())) {
      await setWearEnabled(false);
    }
  }

  const health = Platform.OS === 'ios' ? t('smartwatch.healthIos') : t('smartwatch.healthAndroid');

  // Code-Eingabe (Garmin) liegt unten — beim Fokussieren über die Tastatur scrollen
  const scrollRef = useRef<ScrollView>(null);
  function scrollToInput() {
    const scroll = () => scrollRef.current?.scrollToEnd({ animated: true });
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      sub.remove();
      scroll();
    });
    setTimeout(() => { sub.remove(); scroll(); }, 400);
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <ScrollView
      ref={scrollRef}
      style={styles.root}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.question}>{t('smartwatch.question')}</Text>
      <Text style={styles.intro}>{t('smartwatch.intro')}</Text>

      {loading ? (
        <ActivityIndicator color="#00E5FF" style={{ marginTop: 24 }} />
      ) : (
        <View style={styles.card}>
          {watchBrandsForPlatform().map((b, i, list) => {
            const selected = b === brand;
            const isDetected = !!detectedName && b === suggestedBrand();
            const hint = isDetected
              ? t('smartwatch.detected', { name: detectedName })
              : b === 'wearos' || b === 'other'
                ? t(`smartwatch.brandHints.${b}`)
                : '';
            return (
              <TouchableOpacity
                key={b}
                style={[styles.option, i < list.length - 1 && styles.optionDivider]}
                onPress={() => select(b)}
                activeOpacity={0.7}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <MaterialIcons name={BRAND_ICONS[b]} size={20} color={selected ? '#00E5FF' : '#666'} />
                <View style={{ flex: 1 }}>
                  <View style={styles.labelRow}>
                    <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                      {t(`smartwatch.brands.${b}`)}
                    </Text>
                    {BETA_BRANDS.includes(b) && <Text style={styles.beta}>BETA</Text>}
                  </View>
                  {hint ? <Text style={[styles.optionHint, isDetected && styles.detected]}>{hint}</Text> : null}
                </View>
                <MaterialIcons
                  name={selected ? 'radio-button-checked' : 'radio-button-unchecked'}
                  size={20}
                  color={selected ? '#00E5FF' : '#444'}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {/* ── Details zur gewählten Uhr ── */}
      {brand && NATIVE_WATCH_BRANDS.includes(brand) && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('smartwatch.connectTitle')}</Text>
          <Text style={styles.betaNote}>{t('smartwatch.betaNote')}</Text>
          {isWearSyncAvailable ? (
            <WearWatchSetting />
          ) : (
            <Text style={styles.body}>{t('smartwatch.appleSoon')}</Text>
          )}
        </View>
      )}

      {brand === 'garmin' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('garmin.title')}</Text>
          <GarminConnect onInputFocus={scrollToInput} />
          <Text style={[styles.body, styles.footnote]}>{t('garmin.healthHint', { health })}</Text>
        </View>
      )}

      {brand && ['fitbit', 'huawei', 'amazfit', 'polar', 'other'].includes(brand) && (
        <View style={styles.card}>
          <Text style={styles.body}>
            {t('smartwatch.otherBrand', { brand: t(`smartwatch.brands.${brand}`), health })}
          </Text>
        </View>
      )}

      {brand === 'none' && (
        <View style={styles.card}>
          <Text style={styles.body}>{t('smartwatch.none')}</Text>
        </View>
      )}
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: '#121212' },
  scroll: { padding: 20, paddingBottom: 48 },
  question: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 6 },
  intro:  { color: '#888', fontSize: 13, lineHeight: 19, marginBottom: 16 },
  card:   { backgroundColor: '#1e1e1e', borderRadius: 20, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#2a2a2a' },
  cardTitle: { color: '#e0e0e0', fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.9, marginBottom: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  optionDivider: { borderBottomWidth: 1, borderBottomColor: '#2a2a2a' },
  optionText: { color: '#ccc', fontSize: 15, fontWeight: '600' },
  optionTextSelected: { color: '#fff' },
  optionHint: { color: '#666', fontSize: 12, marginTop: 2 },
  labelRow:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  beta:       { color: '#121212', backgroundColor: '#FF9100', fontSize: 9, fontWeight: '800', letterSpacing: 0.6,
                paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: 'hidden' },
  betaNote:   { color: '#FF9100', fontSize: 12, lineHeight: 17, marginBottom: 8 },
  detected: { color: '#00E5FF' },
  body:   { color: '#aaa', fontSize: 14, lineHeight: 20 },
  error:  { color: '#FF5252', fontSize: 13, marginBottom: 12, textAlign: 'center' },
  footnote: { color: '#777', fontSize: 12, lineHeight: 17, marginTop: 14 },
});
