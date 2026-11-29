/**
 * app/(app)/invite.tsx — Freunde einladen (lib/referral.ts)
 *
 * Eigener Code + Teilen, Statistik, und — in den ersten 7 Tagen nach der
 * Registrierung — Eingabe des Codes eines Freundes.
 */

import { MaterialIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Share, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';

import AiQuotaCard from '@/components/AiQuotaCard';
import { useTranslation } from '@/lib/i18n';
import { getMyReferral, INVITE_URL, redeemReferralCode, type ReferralInfo } from '@/lib/referral';

const C_ACCENT = '#00E5FF';

export default function InviteScreen() {
  const { t } = useTranslation();
  const [info, setInfo] = useState<ReferralInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setInfo(await getMyReferral());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleShare() {
    if (!info) return;
    await Share.share({
      message: t('credits.invite.shareText', { code: info.code, bonus: info.bonusNew, url: INVITE_URL }),
    });
  }

  async function handleRedeem() {
    if (redeeming || !code.trim()) return;
    setRedeeming(true);
    const result = await redeemReferralCode(code);
    setRedeeming(false);
    if (result.ok) {
      Alert.alert(t('credits.invite.title'), t('credits.invite.redeemed', { bonus: result.bonus }));
      setCode('');
      setRefreshKey((k) => k + 1);
      load();
    } else {
      Alert.alert(t('common.error'), t(`credits.invite.errors.${result.reason}` as never));
    }
  }

  if (loading) {
    return (
      <View style={[styles.root, { justifyContent: 'center' }]}>
        <ActivityIndicator color={C_ACCENT} />
      </View>
    );
  }

  if (!info) {
    return (
      <View style={[styles.root, { justifyContent: 'center', padding: 24 }]}>
        <Text style={styles.muted}>{t('credits.invite.errors.generic')}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <MaterialIcons name="card-giftcard" size={44} color={C_ACCENT} style={{ alignSelf: 'center' }} />
        {!info.enabled ? (
          <Text style={styles.lead}>{t('credits.invite.disabled')}</Text>
        ) : (
          <>
            <Text style={styles.lead}>
              {t('credits.invite.lead', { bonusNew: info.bonusNew, bonusReferrer: info.bonusReferrer })}
            </Text>

            <View style={styles.card}>
              <Text style={styles.label}>{t('credits.invite.yourCode')}</Text>
              <Text style={styles.code} selectable>{info.code}</Text>
              <TouchableOpacity style={styles.cta} onPress={handleShare} activeOpacity={0.85}>
                <MaterialIcons name="share" size={18} color="#062023" />
                <Text style={styles.ctaText}>{t('credits.invite.share')}</Text>
              </TouchableOpacity>
              <Text style={styles.muted}>
                {t('credits.invite.stats', { invited: info.invited, rewarded: info.rewarded, max: info.max })}
              </Text>
            </View>
          </>
        )}

        {info.canRedeem && info.enabled && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('credits.invite.redeemTitle')}</Text>
            <Text style={styles.muted}>{t('credits.invite.redeemSub')}</Text>
            <View style={styles.redeemRow}>
              <TextInput
                value={code}
                onChangeText={setCode}
                placeholder={t('credits.invite.redeemPlaceholder')}
                placeholderTextColor="#555"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={12}
                style={styles.input}
              />
              <TouchableOpacity
                style={[styles.redeemBtn, (redeeming || !code.trim()) && { opacity: 0.5 }]}
                onPress={handleRedeem}
                disabled={redeeming || !code.trim()}>
                {redeeming ? <ActivityIndicator color="#062023" /> : <Text style={styles.ctaText}>{t('credits.invite.redeem')}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        )}
        {info.wasReferred && <Text style={styles.muted}>{t('credits.invite.wasReferred')}</Text>}

        <AiQuotaCard refreshKey={refreshKey} />
        <Text style={styles.rules}>{t('credits.invite.rules')}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#121212' },
  body: { padding: 20, paddingBottom: 40, gap: 16 },
  lead: { color: '#ddd', fontSize: 15, textAlign: 'center', lineHeight: 21 },
  card: { backgroundColor: '#1e1e1e', borderRadius: 14, padding: 16, gap: 10 },
  cardTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  label: { color: '#aaa', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, textAlign: 'center' },
  code: { color: '#fff', fontSize: 30, fontWeight: '900', letterSpacing: 4, textAlign: 'center' },
  cta: {
    backgroundColor: C_ACCENT, borderRadius: 12, paddingVertical: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  ctaText: { color: '#062023', fontSize: 15, fontWeight: '800' },
  muted: { color: '#888', fontSize: 12, lineHeight: 17, textAlign: 'center' },
  redeemRow: { flexDirection: 'row', gap: 10 },
  input: {
    flex: 1, backgroundColor: '#121212', color: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#2e2e2e',
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, letterSpacing: 2,
  },
  redeemBtn: { backgroundColor: C_ACCENT, borderRadius: 10, paddingHorizontal: 16, justifyContent: 'center' },
  rules: { color: '#666', fontSize: 11, lineHeight: 16, textAlign: 'center' },
});
