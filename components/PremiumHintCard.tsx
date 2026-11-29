/**
 * components/PremiumHintCard.tsx — eigener, dezenter Premium-Hinweis auf dem
 * Dashboard (Logik: lib/premiumHint.ts). Keine fremde Werbung, kein Tracking.
 */

import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { usePremium } from '@/hooks/usePremium';
import { useTranslation } from '@/lib/i18n';
import { dismissPremiumHint, getHintDismissedAt, shouldShowPremiumHint } from '@/lib/premiumHint';
import { fetchAiQuota } from '@/services/gemini/client';
import { supabase } from '@/services/supabaseClient';

export default function PremiumHintCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isPremium, loading } = usePremium();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (loading || isPremium) {
      setVisible(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const [{ data }, dismissedAt] = await Promise.all([supabase.auth.getUser(), getHintDismissedAt()]);
      const signedUpAt = data.user?.created_at ?? null;
      // Erst die billigen Prüfungen, das Kontingent nur wenn nötig (Friends ausschließen).
      if (!shouldShowPremiumHint({ isPremium, tier: 'free', signedUpAt, dismissedAt })) return;
      const quota = await fetchAiQuota();
      if (!cancelled) setVisible(shouldShowPremiumHint({ isPremium, tier: quota?.tier ?? 'free', signedUpAt, dismissedAt }));
    })();
    return () => {
      cancelled = true;
    };
  }, [isPremium, loading]);

  if (!visible) return null;

  return (
    <View style={styles.card}>
      <MaterialIcons name="favorite-border" size={20} color="#00E5FF" />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.title}>{t('credits.hint.title')}</Text>
        <Text style={styles.body}>{t('credits.hint.body')}</Text>
        <View style={styles.actions}>
          <TouchableOpacity onPress={() => router.push('/paywall')}>
            <Text style={styles.cta}>{t('credits.hint.cta')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setVisible(false);
              dismissPremiumHint();
            }}>
            <Text style={styles.dismiss}>{t('credits.hint.dismiss')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', gap: 12, backgroundColor: '#1e1e1e', borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: '#00E5FF33', marginBottom: 12,
  },
  title: { color: '#fff', fontSize: 14, fontWeight: '700' },
  body: { color: '#aaa', fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 18, marginTop: 4 },
  cta: { color: '#00E5FF', fontSize: 13, fontWeight: '700' },
  dismiss: { color: '#777', fontSize: 13 },
});
