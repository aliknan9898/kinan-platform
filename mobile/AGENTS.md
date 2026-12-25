# AGENTS.md — mobile app (Flutter) rules for Codex and other agents

Read before any change under `mobile/`: `../AGENTS.md`, `CLAUDE.md` (this folder — every **MUST** rule applies to you
too), then `../docs/archive/reports/10_CODEX_TASKS.md` (your work queue) and `../docs/archive/reports/02_PWA_TO_NATIVE_COMPARISON.md`.

## Branch
Work on `feat/mobile-native-pwa-parity` (or a new `feat/mobile-…` branch from it). Never commit to `main`: a merge
deploys https://kinan.shop automatically. Never merge, publish to a store, create signing keys, or run paid CI
(macOS runners) without the owner's explicit approval.

## Toolchain
Flutter **3.50.3** (Dart 3.14), JDK 21 for Android builds, Android SDK platform 36. Run from `mobile/`:
```bash
flutter pub get
flutter gen-l10n
dart format --line-length 140 lib test
flutter analyze
flutter test
python3 tool/check_store_compliance.py
python3 tool/check_native_config.py
```
All must pass before every commit (`flutter analyze`: "No issues found").

## The rules people break most often
- The website `public/shop.html` is the design and behaviour source of truth. Copy its layout, texts and order of
  sections. Do not edit it. Do not invent a different design.
- Screens never call Dio / `KinanApiClient`. Path: screen → provider (`<feature>_module.dart`) → repository
  interface (`domain/`) → implementation (`data/`) → `KinanApiClient` with a path in `KinanPaths`, JSON read with
  `JsonReader` (`lib/core/network/kinan_api_client.dart`).
- Features import other features only through `domain/` or `<feature>_module.dart`.
- Money is `Money` (integer minor units + currency), never `double`. Website endpoints send major units: use
  `JsonReader.moneyFromMajor`.
- UI uses the design system only: `context.k` colours, `KinanType.of(context)`, `AppSpacing`, `AppRadius`, and the
  components in `lib/core/ui/kinan_ui.dart` (KPanel, KButton, KPill, KField, KSegmented, KEmptyState, KFold,
  KDisclosure, KLinkRow, KBackLink, showKToast). Pages use `StorePage` (from `catalog_module.dart`).
- Every visible text goes in `lib/l10n/app_en.arb` **and** `app_ar.arb` (Arabic: reuse the website's Arabic, found in
  `public/assets/i18n.js`). Use `EdgeInsetsDirectional` / `AlignmentDirectional` (RTL).
- Forbidden in the app (App Store 3.1.3, enforced by `tool/check_store_compliance.py`, comments included): wallet,
  store credit, points, gift cards, top-ups, subscriptions, invite rewards. Skip those website parts.
- No new Android permission (camera, location, media, storage…) and no new iOS permission string without owner
  approval. Pick photos with `image_picker` (system photo picker, no permission).
- POST / PUT / PATCH / DELETE that touch money or orders: one tap = one request, never auto-retried; a repeated
  user action reuses the same `Idempotency-Key`.
- Anything new stored on the phone needs an eraser in `lib/composition.dart` (`localDataErasersProvider`) + a test.
- Tests use the fake adapter (`test/support/fake_http.dart`, `test/support/test_app.dart`); never the real network.
  Add widget tests for loading / empty / error / signed-in states of every screen you touch.
- No secrets anywhere (app, tests, commits, reports). Report to the owner in Arabic.
