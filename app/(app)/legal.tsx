/**
 * app/(app)/legal.tsx — "Rechtliches"
 *
 * Impressum, Datenschutzerklärung, Nutzungsbedingungen (errechnete Werte,
 * keine Gewähr, Haftung) + rechtliche/gesundheitliche Hinweise.
 *
 * Die Datenschutzerklärung muss inhaltlich mit der öffentlichen Fassung
 * (docs/datenschutz.html, verlinkt in App Store Connect und Play Console)
 * übereinstimmen — Änderungen immer in beiden Dateien. Der Zyklus-/Perioden-Teil
 * stellt klar, dass die Berechnungen nur eine rechnerische, keine tatsächliche
 * Sicherheit bieten (keine Verhütungsmethode).
 *
 * Texte: lib/i18n/translations/legal.ts (Deutsch ist maßgeblich, Englisch ist
 * eine Übersetzung).
 *
 * Öffentliche Fassungen (Store-URLs): docs/impressum.html, docs/datenschutz.html,
 * docs/nutzungsbedingungen.html → https://milan-muc.de/avorasport/
 */

import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { rechnerischeSicherheitHinweis } from '@/lib/cycle';
import { useTranslation } from '@/lib/i18n';

export default function LegalScreen() {
  const { t } = useTranslation();
  const translationNote = t('legal.translationNote');

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      {translationNote ? <Text style={styles.hint}>{translationNote}</Text> : null}

      {/* ── Impressum ── */}
      <Section title={t('legal.imprint.title')}>
        <Text style={styles.body}>{t('legal.imprint.info')}</Text>
        <Text style={styles.body}>{t('legal.imprint.address')}</Text>
        <Text style={styles.body}>{t('legal.imprint.contact')}</Text>
        <Text style={styles.body}>{t('legal.imprint.contactDetails')}</Text>
        <Text style={styles.hint}>{t('legal.imprint.responsible')}</Text>
        <Text style={styles.hint}>{t('legal.imprint.dispute')}</Text>
      </Section>

      {/* ── Datenschutzerklärung (Pflicht für beide Stores) ── */}
      <Section title={t('legal.privacy.title')}>
        <Text style={styles.body}>{t('legal.privacy.intro')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.controllerTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.controller')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.dataTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.dataAccount')}</Text>
        <Text style={styles.body}>{t('legal.privacy.dataProfile')}</Text>
        <Text style={styles.body}>{t('legal.privacy.dataContent')}</Text>
        <Text style={styles.body}>{t('legal.privacy.dataHealth')}</Text>
        <Text style={styles.body}>{t('legal.privacy.dataPhotos')}</Text>
        <Text style={styles.body}>{t('legal.privacy.dataWatch')}</Text>
        <Text style={styles.body}>{t('legal.privacy.dataPurchases')}</Text>
        <Text style={styles.body}>{t('legal.privacy.dataTech')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.purposeTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.purpose')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.legalBasisTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.legalBasis')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.healthTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.health')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.aiTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.ai')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.recipientsTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.recipients')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.thirdCountryTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.thirdCountry')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.trackingTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.tracking')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.retentionTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.retention')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.deletionTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.deletion')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.rightsTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.rights')}</Text>

        <Text style={styles.subTitle}>{t('legal.privacy.ageTitle')}</Text>
        <Text style={styles.body}>{t('legal.privacy.age')}</Text>

        <Text style={styles.hint}>{t('legal.privacy.asOf')}</Text>
      </Section>

      {/* ── Nutzungsbedingungen: errechnete Werte / Gewährleistung / Haftung ── */}
      <Section title={t('legal.terms.title')}>
        <Text style={styles.subTitle}>{t('legal.terms.calculatedTitle')}</Text>
        <Text style={styles.body}>{t('legal.terms.calculatedIntro')}</Text>
        <Text style={styles.body}>{t('legal.terms.calculatedList')}</Text>
        <Text style={styles.body}>{t('legal.terms.calculatedBasis')}</Text>

        <Text style={styles.subTitle}>{t('legal.terms.warrantyTitle')}</Text>
        <Text style={styles.body}>{t('legal.terms.warranty')}</Text>

        <Text style={styles.subTitle}>{t('legal.terms.liabilityTitle')}</Text>
        <Text style={styles.body}>{t('legal.terms.liability')}</Text>

        <Text style={styles.subTitle}>{t('legal.terms.betaTitle')}</Text>
        <Text style={styles.body}>{t('legal.terms.beta')}</Text>

        <Text style={styles.subTitle}>{t('legal.terms.lawTitle')}</Text>
        <Text style={styles.body}>{t('legal.terms.law')}</Text>
        <Text style={styles.hint}>{t('legal.terms.asOf')}</Text>
      </Section>

      {/* ── Gesundheitshinweis Zyklus-Tracking ── */}
      <Section title={t('legal.cycle.title')}>
        <Text style={styles.body}>{rechnerischeSicherheitHinweis()}</Text>
        <Text style={styles.body}>{t('legal.cycle.method')}</Text>
        <Text style={styles.body}>{t('legal.cycle.safeDays')}</Text>
      </Section>

      {/* ── Abonnement ── */}
      <Section title={t('legal.subscription.title')}>
        <Text style={styles.body}>{t('legal.subscription.offer')}</Text>
        <Text style={styles.body}>{t('legal.subscription.billing')}</Text>
        <Text style={styles.body}>{t('legal.subscription.terms')}</Text>
        <Text style={styles.body}>{t('legal.subscription.credits')}</Text>
        <Text style={styles.body}>{t('legal.subscription.referral')}</Text>
      </Section>

      {/* ── Allgemein ── */}
      <Section title={t('legal.general.title')}>
        <Text style={styles.body}>{t('legal.general.body')}</Text>
      </Section>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#121212' },
  scroll: { padding: 20, gap: 16, paddingBottom: 48 },
  card: {
    backgroundColor: '#1e1e1e',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a2a2a',
    padding: 16,
    gap: 10,
  },
  cardTitle: { color: '#fff', fontSize: 15, fontWeight: '800' },
  subTitle: { color: '#eee', fontSize: 13, fontWeight: '700', marginTop: 4 },
  body: { color: '#ccc', fontSize: 13, lineHeight: 19 },
  hint: { color: '#777', fontSize: 12, lineHeight: 17 },
});
