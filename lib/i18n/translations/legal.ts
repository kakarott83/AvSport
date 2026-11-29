import { defineMessages } from '../define';

export default defineMessages(
  {
    translationNote: '',
    imprint: {
      title: 'Impressum',
      info: 'Angaben gemäß § 5 DDG:',
      address: 'Michael Lange\nPfeivestlstraße 5\n81243 München\nDeutschland',
      contact: 'Kontakt:',
      contactDetails: 'E-Mail: support@milan-muc.de\nIn der App: Profil → Feedback geben',
      responsible: 'Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV: Michael Lange, Anschrift wie oben.',
      dispute:
        'Verbraucherstreitbeilegung: Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.',
    },
    privacy: {
      title: 'Datenschutzerklärung',
      intro:
        'Diese Erklärung beschreibt, welche Daten AvoraSport verarbeitet, zu welchem Zweck und auf welcher Rechtsgrundlage.',
      controllerTitle: '1. Verantwortlicher',
      controller:
        'Verantwortlich für die Verarbeitung ist der oben im Impressum genannte Anbieter. Für Fragen zum Datenschutz nutze die dort angegebene E-Mail-Adresse.',
      dataTitle: '2. Welche Daten verarbeitet werden',
      dataAccount:
        'Konto: E-Mail-Adresse und Passwort (nur als Hashwert gespeichert). Bei der Anmeldung über Apple oder Google erhalten wir von dort deine E-Mail- bzw. Weiterleitungsadresse, kein Passwort.',
      dataProfile:
        'Profil und Ziele: Anzeigename, Geschlecht, Geburtsdatum, Größe, Gewicht, Fitnesslevel, Aktivitätsniveau, Trainings-, Kalorien- und Wasserziele, Erinnerungs-Einstellungen, Sprache, Premium-Status.',
      dataContent:
        'Inhalte, die du erfasst: Trainingspläne und absolvierte Workouts, Mahlzeiten mit Nährwerten, Wasseraufnahme, Körperwerte, Speisepläne, Zyklus-Einträge und Ovulationstests, Reaktionen auf Tipps.',
      dataHealth:
        'Daten aus Apple Health bzw. Health Connect: Schritte, Aktivitätskalorien und – nur wenn du es erlaubst – Perioden- und Ovulationstest-Daten. Die App liest diese Daten nur, sie schreibt nichts zurück. Importierte Werte werden in deinem Konto gespeichert.',
      dataPhotos:
        'Fotos vom Essen: Das Bild wird zur Erkennung über unseren Server an den KI-Dienst übertragen und dort nicht dauerhaft gespeichert. In deinem Konto landet nur das Ergebnis (Bezeichnung und Nährwerte), nicht das Foto.',
      dataWatch:
        'Smartwatch (optional): Wählst du unter „Profil → Smartwatch“ eine Uhr, speichern wir die gewählte Marke. Mit Garmin, Apple Watch (Beta) und Wear OS (Beta) zeigt die Uhr deine Tageswerte und Trainingspläne an; Wasser-Einträge und Trainingssätze von der Uhr werden in deinem Konto gespeichert. Dafür erhält die Uhr einen zufälligen Zugangsschlüssel – wir speichern davon nur einen Hashwert sowie den Gerätenamen und den Zeitpunkt der letzten Verbindung. Garmin-Uhren übertragen die Daten über die App Garmin Connect auf deinem Handy, Apple Watch und Wear OS über die Systemdienste von Apple bzw. Google. Schritte zeigt die Garmin-Uhr direkt aus ihren eigenen Messwerten an.',
      dataPurchases:
        'Käufe, Guthaben und Einladungen: Abo-Status, gekaufte KI-Pakete und dein Guthaben, Kaufbelege von RevenueCat (Produkt, Preis, Store, Zeitpunkt – keine Zahlungsdaten, die verarbeitet ausschließlich Apple bzw. Google) sowie bei „Freunde einladen“ dein Einladungscode und wer wen eingeladen hat.',
      dataTech:
        'Technische Daten: Zeitpunkte deiner Einträge, bei Feedback zusätzlich App-Version und Plattform, sowie Protokolle zu KI-Anfragen (Modell, Umfang, Kosten, Status) für Abrechnung, Limits und Missbrauchsvermeidung.',
      purposeTitle: '3. Zwecke',
      purpose:
        'Die Daten werden verarbeitet, um dein Konto zu führen, die Funktionen der App bereitzustellen (Trainings- und Speisepläne, Ernährungs- und Wasser-Tracking, Körperwerte, Zykluskalender, Erinnerungen, Tipps), KI-Inhalte zu erzeugen, das Abo zu prüfen, Support zu leisten sowie Sicherheit und Stabilität zu gewährleisten.',
      legalBasisTitle: '4. Rechtsgrundlagen',
      legalBasis:
        'Art. 6 Abs. 1 lit. b DSGVO (Erfüllung des Nutzungsvertrags) für Konto und App-Funktionen; Art. 9 Abs. 2 lit. a DSGVO (ausdrückliche Einwilligung) für Gesundheits- und Zyklusdaten; Art. 6 Abs. 1 lit. a DSGVO (Einwilligung) für optionale Erinnerungen; Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse) für Sicherheit, Limits und Missbrauchsvermeidung.',
      healthTitle: '5. Gesundheits- und Zyklusdaten',
      health:
        'Zyklusdaten sowie Werte aus Apple Health bzw. Health Connect sind besondere Kategorien personenbezogener Daten. Sie werden nur verarbeitet, wenn du das Zyklus-Tracking oder den Health-Zugriff aktivierst – darin liegt deine ausdrückliche Einwilligung. Du kannst sie jederzeit widerrufen, indem du die Funktion im Profil ausschaltest, die Berechtigung in den Systemeinstellungen entziehst oder dein Konto löschst; der Widerruf wirkt für die Zukunft. Diese Daten werden nicht für Werbung genutzt und nicht verkauft.',
      aiTitle: '6. KI-Funktionen',
      ai:
        'Foto-Erkennung, Trainings- und Speisepläne sowie Übungsbeschreibungen werden von der Gemini-API von Google erzeugt. Die Anfragen laufen über unsere eigene Serverfunktion; übertragen werden nur die für die Anfrage nötigen Angaben (z. B. Foto oder Beschreibung, Ziel, Fitnesslevel, Dauer) – nicht dein Name und nicht deine E-Mail-Adresse.',
      recipientsTitle: '7. Empfänger',
      recipients:
        '• Supabase – Hosting von Datenbank, Anmeldung und Serverfunktionen (Serverstandort Irland, EU)\n• Google – Gemini-API für die KI-Funktionen\n• USDA FoodData Central – Suche in der Lebensmitteldatenbank (übertragen wird nur der Suchbegriff)\n• RevenueCat – Abwicklung und Prüfung der Abonnements\n• Apple bzw. Google Play – Abrechnung des Abos; Zahlungsdaten erhalten wir nicht\n• Strato – Versand von E-Mails (Bestätigungscodes, Passwort zurücksetzen) und deiner Feedback-Nachricht an unser Support-Postfach\n• Garmin – Übertragung zwischen Garmin-Uhr und unserem Server über Garmin Connect (nur wenn du die Garmin-App nutzt)\n• Apple bzw. Google – Datenaustausch zwischen Handy und Smartwatch (nur wenn du Apple Watch bzw. Wear OS nutzt)',
      thirdCountryTitle: '8. Übermittlung in Drittländer',
      thirdCountry:
        'Datenbank und Anmeldung liegen in der EU (Irland). Google, Apple, Garmin, RevenueCat und USDA FoodData Central haben ihren Sitz bzw. Server (auch) in den USA; die Übermittlung erfolgt auf Grundlage von EU-Standardvertragsklauseln bzw. eines Angemessenheitsbeschlusses (EU-US Data Privacy Framework).',
      trackingTitle: '9. Kein Tracking, keine Werbung',
      tracking:
        'Die App enthält keine Werbe-, Analyse- oder Tracking-Bibliotheken und erstellt keine Profile zu Werbezwecken. Erinnerungen werden lokal auf deinem Gerät geplant – es gibt keine Push-Nachrichten von unseren Servern und keine Geräte-Push-Token.',
      retentionTitle: '10. Speicherdauer',
      retention:
        'Deine Inhalte bleiben gespeichert, solange dein Konto besteht. Mit der Löschung des Kontos werden Profil, Trainings-, Ernährungs-, Körper- und Zyklusdaten, Speisepläne sowie verknüpfte Uhren gelöscht. Entkoppelst du eine Uhr in der App, wird ihr Zugangsschlüssel sofort gelöscht. Feedback-Nachrichten und Kosten-/Abrechnungsprotokolle bleiben ohne Bezug zu deinem Konto (anonymisiert) erhalten.',
      deletionTitle: '11. Konto löschen',
      deletion:
        'Du kannst dein Konto jederzeit selbst löschen: „Profil → Konto löschen". Die Löschung erfolgt sofort und ist nicht rückholbar. Ein laufendes Abo musst du zusätzlich in den Abo-Einstellungen von Apple bzw. Google Play kündigen.',
      rightsTitle: '12. Deine Rechte',
      rights:
        'Du hast das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21 DSGVO) sowie das Recht, eine erteilte Einwilligung jederzeit zu widerrufen. Wende dich dazu an die im Impressum genannte Adresse. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren – zuständig ist das Bayerische Landesamt für Datenschutzaufsicht (BayLDA), Promenade 18, 91522 Ansbach.',
      ageTitle: '13. Alter',
      age:
        'Die App ist für Personen ab 16 Jahren gedacht. Jüngere sollten sie nur mit Einwilligung der Erziehungsberechtigten nutzen.',
      asOf: 'Stand: November 2026',
    },
    terms: {
      title: 'Nutzungsbedingungen (AGB)',
      calculatedTitle: '1. Errechnete Werte',
      calculatedIntro:
        'Alle in AvoraSport angezeigten Werte werden automatisch errechnet oder geschätzt; es handelt sich nicht um Messwerte. Dazu gehören insbesondere:',
      calculatedList:
        '• Zyklusphasen, Periodenprognosen, fruchtbares Fenster, Eisprung und die Einschätzung des Empfängnisrisikos\n• Kalorien- und Nährwerte von Mahlzeiten (KI-Erkennung aus Fotos und Beschreibungen sowie Lebensmitteldatenbanken)\n• Kalorienziel, Wasserziel und Kalorienverbrauch aus Training und Schritten\n• KI-erstellte Trainingspläne und Übungsbeschreibungen',
      calculatedBasis:
        'Die Berechnungen beruhen auf Durchschnittswerten, deinen eigenen Angaben und Daten Dritter (z. B. Apple Health, Health Connect, USDA FoodData Central). Sie können erheblich von den tatsächlichen Werten abweichen.',
      warrantyTitle: '2. Keine Gewähr',
      warranty:
        'Der Anbieter übernimmt keine Gewähr für die Richtigkeit, Vollständigkeit und Aktualität der errechneten Werte. Entscheidungen über Gesundheit, Ernährung, Training, Verhütung oder Kinderwunsch solltest du nicht allein auf diese Werte stützen.',
      liabilityTitle: '3. Haftung',
      liability:
        'Der Anbieter haftet unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Verletzung des Lebens, des Körpers oder der Gesundheit sowie nach dem Produkthaftungsgesetz. Bei leicht fahrlässiger Verletzung wesentlicher Vertragspflichten ist die Haftung auf den vorhersehbaren, vertragstypischen Schaden begrenzt. Im Übrigen ist die Haftung für Schäden, die auf der Verwendung errechneter Werte beruhen, ausgeschlossen.',
      betaTitle: '4. Beta-Funktionen',
      beta:
        'Als „Beta“ gekennzeichnete Funktionen – derzeit die Apps für Apple Watch und Wear OS – befinden sich noch in der Testphase. Sie können Fehler enthalten, sich ändern oder eingestellt werden.',
      lawTitle: '5. Anwendbares Recht',
      law:
        'Es gilt das Recht der Bundesrepublik Deutschland. Zwingende Verbraucherschutzvorschriften des Staates, in dem du deinen gewöhnlichen Aufenthalt hast, bleiben unberührt.',
      asOf: 'Stand: November 2026',
    },
    cycle: {
      title: 'Hinweis zum Zyklus- und Perioden-Tracking',
      method:
        'Die angezeigten Phasen (Menstruation, Follikelphase, Eisprung, Lutealphase) und das fruchtbare Fenster beruhen auf der sogenannten Kalendermethode. Der errechnete Eisprung 14 Tage nach Beginn der Blutung ist ein Mittelwert; der tatsächliche Eisprung kann um mehrere Tage abweichen – besonders bei unregelmäßigem Zyklus, nach Absetzen hormoneller Verhütung, bei Stress, Krankheit, Reisen, Stillzeit oder in den Wechseljahren. Hast du einen positiven Ovulationstest (LH) erfasst oder aus Apple Health bzw. Health Connect übernommen, setzt die App den Eisprung dieses Zyklus auf den Folgetag. Auch das ist nur eine Schätzung: Ein LH-Test zeigt den Eisprung erst kurz vorher an und kann falsch positiv oder negativ sein.',
      safeDays:
        'Die App zeigt keine „sicheren Tage“. Tage außerhalb des fruchtbaren Fensters bedeuten nur, dass die berechnete Wahrscheinlichkeit geringer ist – nicht, dass eine Schwangerschaft ausgeschlossen ist. Die App ist kein Medizinprodukt und keine Verhütungsmethode. Zur Verhütung oder bei Kinderwunsch ersetzt sie keine ärztliche Beratung und keine anerkannte Verhütungs- bzw. Zyklusmethode.',
    },
    subscription: {
      title: 'AvoraSport Premium, KI-Pakete und Einladungen',
      offer:
        'AvoraSport Premium wird als automatisch verlängerndes Abonnement angeboten (monatlich oder jährlich). Der konkrete Preis wird vor dem Kauf im App Store bzw. Google Play angezeigt.',
      billing:
        'Die Zahlung wird bei Kaufbestätigung über deinen App-Store-Account abgebucht. Das Abo verlängert sich automatisch um den gewählten Zeitraum, sofern es nicht spätestens 24 Stunden vor Ablauf der laufenden Periode gekündigt wird. Die Verwaltung und Kündigung des Abos erfolgt in den Account-Einstellungen des jeweiligen Stores.',
      terms:
        'Es gelten die Standard-Nutzungsbedingungen für Apple-Media-Dienste (EULA) bzw. die Google-Play-Nutzungsbedingungen sowie die Datenschutzhinweise dieser App.',
      credits:
        'Kostenlos stehen dir 10 KI-Aktionen pro Kalendermonat zur Verfügung (Essensanalyse, KI-Trainingsplan, KI-Speiseplan); nicht verbrauchte Aktionen verfallen zum Monatsende. Zusätzlich kannst du KI-Pakete einmalig kaufen (z. B. 20 Essensanalysen, 1 Trainingsplan, 1 Speiseplan). Gekauftes Guthaben verfällt nicht, wird erst nach den kostenlosen Aktionen verbraucht, hat keinen Geldwert, ist nicht übertragbar und wird nicht ausgezahlt. Um Kosten und Missbrauch zu begrenzen, können kostenlose KI-Funktionen vorübergehend pausieren; Premium und gekaufte Pakete sind davon nicht betroffen.',
      referral:
        'Freunde einladen: Wer mit deinem Code ein neues Konto anlegt, erhält Bonus-Aktionen; du erhältst Bonus-Aktionen, sobald er seine erste KI-Aktion nutzt. Die Zahl der belohnten Einladungen ist begrenzt. Bonus-Aktionen haben keinen Geldwert. Bei Missbrauch (z. B. Fake- oder Mehrfachkonten) können Bonus-Aktionen entfallen. Die Aktion kann jederzeit geändert oder beendet werden.',
    },
    general: {
      title: 'Allgemeiner Hinweis',
      body:
        'AvoraSport dient der persönlichen Information rund um Training, Ernährung und Zyklus. Die Inhalte stellen keine medizinische Beratung, Diagnose oder Therapieempfehlung dar. Bei gesundheitlichen Fragen wende dich an eine Ärztin oder einen Arzt.',
    },
  },
  {
    translationNote:
      'This English version is provided for convenience. In case of doubt, the German version is legally binding.',
    imprint: {
      title: 'Imprint',
      info: 'Information pursuant to § 5 DDG (German Digital Services Act):',
      address: 'Michael Lange\nPfeivestlstraße 5\n81243 München\nGermany',
      contact: 'Contact:',
      contactDetails: 'Email: support@milan-muc.de\nIn the app: Profile → Give feedback',
      responsible: 'Responsible for content pursuant to § 18 (2) MStV: Michael Lange, address as above.',
      dispute:
        'Consumer dispute resolution: we are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.',
    },
    privacy: {
      title: 'Privacy policy',
      intro:
        'This policy describes which data AvoraSport processes, for what purpose and on what legal basis.',
      controllerTitle: '1. Controller',
      controller:
        'The controller is the provider named in the imprint above. For privacy questions, please use the email address given there.',
      dataTitle: '2. Data we process',
      dataAccount:
        'Account: email address and password (stored only as a hash). If you sign in with Apple or Google, we receive your email or relay address from them – never a password.',
      dataProfile:
        'Profile and goals: display name, gender, date of birth, height, weight, fitness level, activity level, training, calorie and water goals, reminder settings, language, premium status.',
      dataContent:
        'Content you enter: training plans and completed workouts, meals with nutrition values, water intake, body measurements, meal plans, cycle entries and ovulation tests, reactions to tips.',
      dataHealth:
        'Data from Apple Health or Health Connect: steps, active calories and – only if you allow it – period and ovulation test data. The app only reads this data and never writes back. Imported values are stored in your account.',
      dataPhotos:
        'Food photos: the image is sent through our server to the AI service for recognition and is not stored there permanently. Only the result (name and nutrition values) is saved in your account, not the photo.',
      dataWatch:
        'Smartwatch (optional): if you pick a watch under “Profile → Smartwatch”, we store the chosen brand. With Garmin, Apple Watch (beta) and Wear OS (beta), the watch shows your daily values and training plans; water entries and training sets from the watch are saved to your account. For this the watch receives a random access key – we only store a hash of it, the device name and the time of the last connection. Garmin watches transfer data via the Garmin Connect app on your phone, Apple Watch and Wear OS via the system services of Apple or Google. The Garmin watch shows steps directly from its own measurements.',
      dataPurchases:
        'Purchases, credits and invitations: subscription status, purchased AI packs and your credits, purchase records from RevenueCat (product, price, store, time – no payment details, those are processed only by Apple or Google) and, for “Invite friends”, your invite code and who invited whom.',
      dataTech:
        'Technical data: timestamps of your entries, additionally app version and platform when you send feedback, and logs of AI requests (model, size, cost, status) for billing, limits and abuse prevention.',
      purposeTitle: '3. Purposes',
      purpose:
        'We process the data to run your account, provide the app’s features (training and meal plans, nutrition and water tracking, body measurements, cycle calendar, reminders, tips), generate AI content, verify your subscription, provide support and ensure security and stability.',
      legalBasisTitle: '4. Legal bases',
      legalBasis:
        'Art. 6(1)(b) GDPR (performance of the contract) for your account and the app’s features; Art. 9(2)(a) GDPR (explicit consent) for health and cycle data; Art. 6(1)(a) GDPR (consent) for optional reminders; Art. 6(1)(f) GDPR (legitimate interest) for security, limits and abuse prevention.',
      healthTitle: '5. Health and cycle data',
      health:
        'Cycle data and values from Apple Health or Health Connect are special categories of personal data. They are only processed if you enable cycle tracking or health access – this constitutes your explicit consent. You can withdraw it at any time by turning the feature off in your profile, revoking the permission in your system settings or deleting your account; withdrawal takes effect for the future. This data is never used for advertising and never sold.',
      aiTitle: '6. AI features',
      ai:
        'Photo recognition, training and meal plans and exercise descriptions are generated by Google’s Gemini API. Requests run through our own server function; only the data needed for the request is transmitted (e.g. photo or description, goal, fitness level, duration) – not your name and not your email address.',
      recipientsTitle: '7. Recipients',
      recipients:
        '• Supabase – hosting of database, authentication and server functions (servers in Ireland, EU)\n• Google – Gemini API for the AI features\n• USDA FoodData Central – food database search (only the search term is transmitted)\n• RevenueCat – processing and verification of subscriptions\n• Apple or Google Play – subscription billing; we do not receive payment data\n• Strato – sending emails (confirmation codes, password reset) and your feedback message to our support inbox\n• Garmin – transfer between your Garmin watch and our server via Garmin Connect (only if you use the Garmin app)\n• Apple or Google – data exchange between phone and smartwatch (only if you use Apple Watch or Wear OS)',
      thirdCountryTitle: '8. Transfers to third countries',
      thirdCountry:
        'Database and authentication are located in the EU (Ireland). Google, Apple, Garmin, RevenueCat and USDA FoodData Central are based in (or also process data in) the USA; transfers are based on EU standard contractual clauses or an adequacy decision (EU-US Data Privacy Framework).',
      trackingTitle: '9. No tracking, no advertising',
      tracking:
        'The app contains no advertising, analytics or tracking libraries and does not build profiles for advertising purposes. Reminders are scheduled locally on your device – there are no push messages from our servers and no device push tokens.',
      retentionTitle: '10. Retention',
      retention:
        'Your content is stored as long as your account exists. When you delete your account, your profile, training, nutrition, body and cycle data, meal plans and linked watches are deleted. If you unpair a watch in the app, its access key is deleted immediately. Feedback messages and cost/billing logs are kept without any link to your account (anonymised).',
      deletionTitle: '11. Deleting your account',
      deletion:
        'You can delete your account yourself at any time: “Profile → Delete account”. Deletion happens immediately and cannot be undone. An active subscription must additionally be cancelled in your Apple or Google Play subscription settings.',
      rightsTitle: '12. Your rights',
      rights:
        'You have the right of access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction of processing (Art. 18), data portability (Art. 20) and objection (Art. 21 GDPR), as well as the right to withdraw consent at any time. Please contact the address given in the imprint. You may also lodge a complaint with a data protection supervisory authority – the competent authority is the Bavarian Data Protection Authority (BayLDA), Promenade 18, 91522 Ansbach, Germany.',
      ageTitle: '13. Age',
      age:
        'The app is intended for people aged 16 and over. Younger users should only use it with the consent of a parent or guardian.',
      asOf: 'As of: November 2026',
    },
    terms: {
      title: 'Terms of use',
      calculatedTitle: '1. Calculated values',
      calculatedIntro:
        'All values shown in AvoraSport are calculated or estimated automatically; they are not measurements. This includes in particular:',
      calculatedList:
        '• Cycle phases, period forecasts, fertile window, ovulation and the conception-risk estimate\n• Calorie and nutrition values of meals (AI recognition from photos and descriptions as well as food databases)\n• Calorie goal, water goal and calories burned from training and steps\n• AI-generated training plans and exercise descriptions',
      calculatedBasis:
        'The calculations are based on averages, your own input and third-party data (e.g. Apple Health, Health Connect, USDA FoodData Central). They may differ considerably from actual values.',
      warrantyTitle: '2. No warranty',
      warranty:
        'The provider gives no warranty for the accuracy, completeness or timeliness of the calculated values. You should not base decisions about health, nutrition, training, contraception or family planning on these values alone.',
      liabilityTitle: '3. Liability',
      liability:
        'The provider is liable without limitation for intent and gross negligence, for injury to life, body or health, and under the German Product Liability Act. In the event of slightly negligent breach of essential contractual obligations, liability is limited to the foreseeable damage typical for the contract. Otherwise, liability for damages based on the use of calculated values is excluded.',
      betaTitle: '4. Beta features',
      beta:
        'Features marked “beta” – currently the apps for Apple Watch and Wear OS – are still being tested. They may contain errors, change or be discontinued.',
      lawTitle: '5. Applicable law',
      law:
        'The law of the Federal Republic of Germany applies. Mandatory consumer protection provisions of the country in which you have your habitual residence remain unaffected.',
      asOf: 'As of: November 2026',
    },
    cycle: {
      title: 'Note on cycle and period tracking',
      method:
        'The phases shown (menstruation, follicular phase, ovulation, luteal phase) and the fertile window are based on the so-called calendar method. The calculated ovulation 14 days after the start of bleeding is an average; actual ovulation can vary by several days – especially with an irregular cycle, after stopping hormonal contraception, with stress, illness, travel, breastfeeding or during menopause. If you have logged a positive ovulation test (LH) or imported one from Apple Health or Health Connect, the app sets that cycle’s ovulation to the following day. This is also only an estimate: an LH test only indicates ovulation shortly beforehand and can be falsely positive or negative.',
      safeDays:
        'The app does not show any “safe days”. Days outside the fertile window only mean that the calculated probability is lower – not that pregnancy is ruled out. The app is not a medical device and not a method of contraception. For contraception or when trying to conceive, it does not replace medical advice or a recognized contraceptive or cycle method.',
    },
    subscription: {
      title: 'AvoraSport Premium, AI packs and invitations',
      offer:
        'AvoraSport Premium is offered as an auto-renewing subscription (monthly or yearly). The exact price is shown in the App Store or Google Play before purchase.',
      billing:
        'Payment is charged to your app store account upon confirmation of purchase. The subscription renews automatically for the selected period unless cancelled at least 24 hours before the end of the current period. You can manage and cancel the subscription in the account settings of the respective store.',
      terms:
        "Apple's standard Licensed Application End User License Agreement (EULA) or the Google Play Terms of Service apply, as well as this app's privacy notice.",
      credits:
        'You get 10 free AI actions per calendar month (food analysis, AI training plan, AI meal plan); unused actions expire at the end of the month. You can also buy one-time AI packs (e.g. 20 food analyses, 1 training plan, 1 meal plan). Purchased credits do not expire, are used only after your free actions, have no monetary value, are not transferable and cannot be paid out. To limit costs and abuse, free AI features may pause temporarily; Premium and purchased packs are not affected.',
      referral:
        'Invite friends: anyone who creates a new account with your code receives bonus actions; you receive bonus actions once they use their first AI action. The number of rewarded invitations is limited. Bonus actions have no monetary value. In case of abuse (e.g. fake or multiple accounts) bonus actions may be withdrawn. The programme may be changed or ended at any time.',
    },
    general: {
      title: 'General note',
      body:
        'AvoraSport provides personal information about training, nutrition and cycle. The content does not constitute medical advice, diagnosis or treatment recommendations. For health questions, please consult a doctor.',
    },
  },
);
