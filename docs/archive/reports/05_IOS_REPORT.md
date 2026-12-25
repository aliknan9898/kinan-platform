# 05 — iOS report

## Configuration (checked by `mobile/tool/check_native_config.py`: passed)
- Bundle id `shop.kinan.app` (unchanged), deployment target iOS 15.0.
- `Runner.entitlements`: associated domains (`applinks:kinan.shop`), Sign in with Apple, push; Apple Pay merchant
  `merchant.shop.kinan.app`.
- `PrivacyInfo.xcprivacy`: no tracking; collected data types for App Functionality only.
- Edge swipe-back: Flutter's default iOS page transition (Cupertino) via `PageTransitionsTheme()`.
- Sign in with Apple shown on iOS next to Google with the same prominence (guideline 4.8).
- No wallet / points / gift cards / subscriptions in the app (guideline 3.1.3): `tool/check_store_compliance.py` passed.

## Build status
| Artifact | Status | Reason |
|---|---|---|
| IPA (signed) | ⛔ **not built** | Needs Apple signing (certificate + profile). No signed IPA exists. |
| Unsigned archive in CI | ✅ built 2026-12-15 (owner approval) | `mobile-ci` run 49431800029, job `ios-archive` (`macos-15`, `flutter build ipa --no-codesign`) on `77c96d3`: success, xcarchive present with its bundle id. Unsigned: cannot be installed or uploaded. Not kept. |
| TestFlight | ⛔ needs owner | Apple Developer account, distribution certificate, provisioning profile, App Store Connect record, owner approval to upload. |

## Missing for the App Store
- `GoogleService-Info.plist` / `FIREBASE_IOS_APP_ID` and an **APNs auth key** uploaded to Firebase → no push on iOS.
- `GOOGLE_IOS_CLIENT_ID` empty → Google sign-in on iOS will not work.
- Apple Pay merchant ID certificate in Stripe; Sign in with Apple service configuration for `POST /api/auth/apple`.
- App privacy labels in App Store Connect must match `PrivacyInfo.xcprivacy`.
- Real-device tests (iPhone + iPad) are required; nothing has run on iOS.
