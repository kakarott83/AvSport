#!/usr/bin/env node
/**
 * Erzeugt die öffentlichen Rechtstexte (Store-URLs) aus denselben Texten wie die
 * App (lib/i18n/translations/legal.ts) — App und Website laufen so nie auseinander.
 *
 *   node scripts/build-legal-pages.js
 *
 * Ausgabe: docs/impressum.html, docs/datenschutz.html, docs/nutzungsbedingungen.html
 * Hochladen nach https://milan-muc.de/avorasport/ (siehe scripts/deploy-legal.sh).
 */
require('sucrase/register');
const fs = require('fs');
const path = require('path');

const legal = require('../lib/i18n/translations/legal.ts').default;
const OUT = path.join(__dirname, '..', 'docs');
const BASE = 'https://milan-muc.de/avorasport';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Text aus legal.ts → HTML: „• “-Zeilen als Liste, sonst Absätze mit Zeilenumbruch. */
function block(text) {
  const lines = String(text).split('\n');
  if (lines.every((l) => l.startsWith('• '))) {
    return `<ul>${lines.map((l) => `<li>${esc(l.slice(2))}</li>`).join('')}</ul>`;
  }
  return `<p>${lines.map(esc).join('<br>')}</p>`;
}

const h2 = (t) => `<h2>${esc(t)}</h2>`;

function page({ file, titleDe, titleEn, de, en }) {
  const html = `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titleDe)} – AvoraSport</title>
<!-- Automatisch erzeugt von scripts/build-legal-pages.js aus lib/i18n/translations/legal.ts — nicht von Hand ändern. -->
<style>
  :root { color-scheme: light dark; }
  body {
    margin: 0 auto; padding: 24px 20px 64px; max-width: 46rem;
    font: 16px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    color: #1c1c1e; background: #fff;
  }
  h1 { font-size: 1.6rem; margin-bottom: .2em; }
  h2 { font-size: 1.1rem; margin-top: 2em; }
  .meta { color: #666; font-size: .9rem; margin-top: 0; }
  .box { background: #f5f5f7; border-radius: 10px; padding: 12px 16px; }
  ul { padding-left: 1.2em; }
  nav, footer { font-size: .9rem; color: #666; }
  nav a { margin-right: 1em; }
  footer { margin-top: 3em; border-top: 1px solid #ddd; padding-top: 1em; }
  section + section { margin-top: 4em; border-top: 1px solid #ddd; padding-top: 1em; }
  a { color: #0a7ea4; }
  @media (prefers-color-scheme: dark) {
    body { color: #e8e8ea; background: #121212; }
    .box { background: #1e1e1e; }
    footer, section + section { border-color: #2a2a2a; }
  }
</style>
</head>
<body>
<nav>
  <a href="${BASE}/impressum.html">Impressum</a>
  <a href="${BASE}/datenschutz.html">Datenschutz</a>
  <a href="${BASE}/nutzungsbedingungen.html">Nutzungsbedingungen</a>
  <a href="${BASE}/konto-loeschen.html">Konto löschen</a>
</nav>

<section lang="de">
<h1>${esc(titleDe)}</h1>
<p class="meta">AvoraSport · <a href="#en">English version below</a></p>
${de}
</section>

<section lang="en" id="en">
<h1>${esc(titleEn)}</h1>
<p class="meta">AvoraSport · ${esc(legal.en.translationNote)}</p>
${en}
</section>

<footer>AvoraSport · Michael Lange · <a href="mailto:support@milan-muc.de">support@milan-muc.de</a></footer>
</body>
</html>
`;
  fs.writeFileSync(path.join(OUT, file), html, 'utf8');
  console.log('geschrieben:', path.join('docs', file));
}

// ── Impressum ────────────────────────────────────────────────────────────────
const imprint = (L) => [
  block(L.imprint.info),
  `<div class="box">${block(L.imprint.address)}</div>`,
  h2(L.imprint.contact.replace(/:$/, '')),
  block(L.imprint.contactDetails),
  block(L.imprint.responsible),
  block(L.imprint.dispute),
].join('\n');

// ── Datenschutz ──────────────────────────────────────────────────────────────
const privacy = (L) => {
  const P = L.privacy;
  return [
    block(P.intro),
    h2(P.controllerTitle),
    `<div class="box">${block(L.imprint.address)}${block(L.imprint.contactDetails)}</div>`,
    h2(P.dataTitle),
    ...['dataAccount', 'dataProfile', 'dataContent', 'dataHealth', 'dataPhotos', 'dataWatch', 'dataPurchases', 'dataTech'].map((k) => block(P[k])),
    h2(P.purposeTitle), block(P.purpose),
    h2(P.legalBasisTitle), block(P.legalBasis),
    h2(P.healthTitle), block(P.health),
    h2(P.aiTitle), block(P.ai),
    h2(P.recipientsTitle), block(P.recipients),
    h2(P.thirdCountryTitle), block(P.thirdCountry),
    h2(P.trackingTitle), block(P.tracking),
    h2(P.retentionTitle), block(P.retention),
    h2(P.deletionTitle), block(P.deletion),
    h2(P.rightsTitle), block(P.rights),
    h2(P.ageTitle), block(P.age),
    `<p class="meta">${esc(P.asOf)}</p>`,
  ].join('\n');
};

// ── Nutzungsbedingungen (inkl. Abo, Zyklus-Hinweis, allgemeiner Hinweis) ─────
const terms = (L) => {
  const T = L.terms;
  return [
    h2(T.calculatedTitle), block(T.calculatedIntro), block(T.calculatedList), block(T.calculatedBasis),
    h2(T.warrantyTitle), block(T.warranty),
    h2(T.liabilityTitle), block(T.liability),
    h2(T.betaTitle), block(T.beta),
    h2(T.lawTitle), block(T.law),
    h2(L.subscription.title), block(L.subscription.offer), block(L.subscription.billing), block(L.subscription.terms),
    block(L.subscription.credits), block(L.subscription.referral),
    h2(L.cycle.title), block(L.cycle.method), block(L.cycle.safeDays),
    h2(L.general.title), block(L.general.body),
    `<p class="meta">${esc(T.asOf)}</p>`,
  ].join('\n');
};

page({ file: 'impressum.html', titleDe: legal.de.imprint.title, titleEn: legal.en.imprint.title, de: imprint(legal.de), en: imprint(legal.en) });
page({ file: 'datenschutz.html', titleDe: legal.de.privacy.title, titleEn: legal.en.privacy.title, de: privacy(legal.de), en: privacy(legal.en) });
page({ file: 'nutzungsbedingungen.html', titleDe: legal.de.terms.title, titleEn: legal.en.terms.title, de: terms(legal.de), en: terms(legal.en) });

// ── Konto löschen (Pflicht-URL für Google Play → Datensicherheit) ────────────
const deletion = (lang) => {
  const P = legal[lang].privacy;
  const de = lang === 'de';
  return [
    block(de
      ? 'So löschst du dein AvoraSport-Konto und alle zugehörigen Daten.'
      : 'How to delete your AvoraSport account and all associated data.'),
    h2(de ? 'In der App (sofort)' : 'In the app (immediately)'),
    block(de
      ? ['• App öffnen und anmelden', '• Tab „Profil“ → ganz unten „Konto löschen“', '• Beide Rückfragen bestätigen'].join('\n')
      : ['• Open the app and sign in', '• “Profile” tab → at the bottom “Delete account”', '• Confirm both prompts'].join('\n')),
    h2(de ? 'Ohne App (per E-Mail)' : 'Without the app (by email)'),
    block(de
      ? 'Schreib von der E-Mail-Adresse deines Kontos an support@milan-muc.de mit dem Betreff „Konto löschen“. Wir löschen das Konto innerhalb von 30 Tagen und bestätigen dir das per E-Mail.'
      : 'Write from your account email address to support@milan-muc.de with the subject “Delete account”. We delete the account within 30 days and confirm by email.'),
    h2(de ? 'Was gelöscht wird' : 'What is deleted'),
    block(P.deletion),
    block(P.retention),
  ].join('\n');
};

page({ file: 'konto-loeschen.html', titleDe: 'Konto löschen', titleEn: 'Delete account', de: deletion('de'), en: deletion('en') });
