# Languages

Every Kinan app and page speaks Arabic (right to left), English, French, German, Italian and Spanish. It follows the
device: the first of the device's languages that Kinan has, otherwise English. A choice made in Settings wins and is
remembered on the device (`kinan_lang`); "Phone language" goes back to automatic.

## Phone apps
- Texts: `lib/l10n/*_<lang>.arb` in each app and in `packages/kinan_core` and `packages/kinan_account`. English is the template.
- The list of languages: `appLanguages` in `packages/kinan_core/lib/core/preferences/app_preferences.dart`. The setting: `KLanguagePicker`.
- Texts the server writes in English, department names and countries: `packages/kinan_core/lib/l10n/european_text.dart`.
- iOS lists the languages in `Info.plist` (`CFBundleLocalizations`); permission texts are in `ios/Runner/<lang>.lproj`.

## Web pages
- Arabic is written by hand in `public/assets/i18n*.js` and in the pages. The other four come from the server.
- `src/services/uiPhrases.js` collects the English phrases in groups (`shop`, `pages`, `seller`, `ship`, `staff`, `admin`).
- `src/services/uiSeed.json` holds the phrases shared with the apps. The rest are translated by the configured AI service in
  the background (`src/services/uilang.js`, every 10 minutes) and kept in settings as `ui_<lang>` and `ui_<lang>_<group>`.
  Until a phrase is translated it shows in English.
- Pages with `i18n.js` get `/i18n/<lang>.json` plus their group; pages without it load `page-lang.js` and `/i18n/<lang>-pages.json`.

## Not translated
Product titles and descriptions, legal texts, team guides, emails, PDFs and API documentation stay in Arabic and English.
Kinan Libya (`/ly`) is in Arabic only.

`test/app-languages.test.js` fails when a text is missing in one of the languages.
