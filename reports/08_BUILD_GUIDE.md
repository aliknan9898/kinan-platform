# 08 — Build guide

Prerequisites: Flutter 3.50.3, JDK 21, Android SDK (platform 36, build-tools), Xcode 16+ on macOS for iOS.

```bash
cd mobile
flutter pub get
flutter analyze
flutter test
```

Run against a local backend (dev flavor, emulator):
```bash
flutter run --flavor dev --dart-define-from-file=config/dev.json
```

Android:
```bash
flutter build apk --release --flavor prod --dart-define-from-file=config/prod.json
```
```bash
flutter build appbundle --release --flavor prod --dart-define-from-file=config/prod.json
```
Signing: create `android/key.properties` locally (never commit it) pointing at the upload keystore.

iOS (macOS only):
```bash
flutter build ipa --release --dart-define-from-file=config/prod.json
```
Unsigned check: add `--no-codesign`. Upload with Xcode Organizer or Transporter **only after owner approval**.

CI: pull requests and manual dispatch of `mobile-ci` build the AAB (ubuntu) and an unsigned IPA (macos-15).

Visual QA harness (opt-in, needs the local QA backend fixtures):
```bash
flutter test tool/qa/native_shots_test.dart
```

Values in `config/prod.json` that must be filled (public identifiers only, never server secrets):
`GOOGLE_SERVER_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`, `FIREBASE_API_KEY`, `FIREBASE_PROJECT_ID`,
`FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_ANDROID_APP_ID`, `FIREBASE_IOS_APP_ID`.
