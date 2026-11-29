/**
 * components/AiQuotaCard.tsx — „Noch 7 von 10 KI-Aktionen diesen Monat“
 *
 * Zeigt das Monatskontingent (ai_quota_status über ai-proxy action 'quota')
 * und vorhandenes Guthaben. Lädt bei jedem Fokus des Screens neu, damit der
 * Wert nach einer Analyse oder einem Kauf stimmt.
 */

import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getLocale, useTranslation } from '@/lib/i18n';
import { fetchAiQuota, type AiQuota } from '@/services/gemini/client';

const GROUPS = ['scan', 'training_plan', 'meal_plan', 'bonus'] as const;

export function creditList(quota: AiQuota | null, t: (k: never, p?: Record<string, string | number>) => string): string {
  if (!quota) return '';
  return GROUPS.filter((g) => Number(quota.credits[g] ?? 0) > 0)
    .map((g) => `${quota.credits[g]} ${t(`credits.groups.${g}` as never)}`)
    .join(' · ');
}

export default function AiQuotaCard({ refreshKey = 0 }: { refreshKey?: number }) {
  const { t } = useTranslation();
  const [quota, setQuota] = useState<AiQuota | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      fetchAiQuota().then((q) => {
        if (!cancelled) setQuota(q);
      });
      return () => {
        cancelled = true;
      };
    }, [refreshKey]),
  );

  if (!quota) return null;

  const limit = quota.monthly_limit;
  const remaining = quota.monthly_remaining ?? 0;
  const ratio = limit ? Math.min(1, (limit - remaining) / limit) : 0;
  const credits = creditList(quota, t as never);
  const resets = quota.monthly_resets_at
    ? new Date(quota.monthly_resets_at).toLocaleDateString(getLocale(), { day: 'numeric', month: 'long' })
    : null;

  let headline: string;
  if (quota.unlimited) headline = t('credits.quota.unlimited');
  else if (limit == null) headline = t('credits.quota.premium');
  else if (remaining <= 0) headline = t('credits.quota.empty', { limit });
  else headline = t('credits.quota.remaining', { remaining, limit });

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <MaterialIcons name="bolt" size={18} color="#00E5FF" />
        <Text style={styles.title}>{t('credits.quota.title')}</Text>
        {quota.tier === 'friends' && <Text style={styles.badge}>{t('credits.quota.friends')}</Text>}
      </View>
      <Text style={[styles.headline, limit != null && remaining <= 0 && !quota.unlimited && { color: '#FF9100' }]}>{headline}</Text>
      {limit != null && !quota.unlimited && (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(ratio * 100)}%` }, ratio >= 1 && { backgroundColor: '#FF9100' }]} />
        </View>
      )}
      {credits ? <Text style={styles.sub}>{t('credits.quota.credits', { list: credits })}</Text> : null}
      {limit != null && !quota.unlimited && (
        <Text style={styles.sub}>
          {t('credits.quota.counts')}
          {resets ? ` · ${t('credits.quota.resets', { date: resets })}` : ''}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#1e1e1e', borderRadius: 14, padding: 14, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: '#aaa', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, flex: 1 },
  badge: { color: '#062023', backgroundColor: '#00E5FF', fontSize: 10, fontWeight: '900', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 5, overflow: 'hidden' },
  headline: { color: '#fff', fontSize: 16, fontWeight: '700' },
  track: { height: 6, borderRadius: 3, backgroundColor: '#2a2a2a', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: '#00E5FF' },
  sub: { color: '#888', fontSize: 12, lineHeight: 17 },
});
