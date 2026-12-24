# Build guide

## Needed

- Server: Node.js 18 or newer (CI uses 22).
- Apps: Flutter 3.50.3 (`FLUTTER_VERSION` in `.github/workflows/mobile-ci.yml`), Java 21, Android SDK platform 36 and NDK 28.2.13676358. iOS needs macOS with Xcode.

## Commands (repository root)

| Task | Command |
|---|---|
| Server tests | `npm test` |
| Server tests on PostgreSQL (temporary database only) | `npm run test:pg` |
| Start the server locally | `npm start` |
| Format, analyze and test every app | `npm run apps:check` |
| Test APKs of every app | `npm run apps:apk` |
| App Bundles for Google Play | `npm run apps:aab` |
| iOS archives without signing (macOS) | `npm run apps:ios` |
| One app only | `scripts/apps.sh check warehouse reels` |
| Run on a connected phone | `scripts/apps.sh run reels` |

APK: `<app>/build/app/outputs/flutter-apk/app-prod-release.apk`. Bundle: `<app>/build/app/outputs/bundle/prodRelease/`. A test APK is signed with a debug key: install it by hand, stores refuse it.

`config/prod.json` points at the live server. Use `config/dev.json` for tests that write data.

## Signing (owner only)

1. Create one upload key per app with `keytool` (example in `mobile/docs/READINESS_CHECKLIST.md`, row 9). Keep two offline copies.
2. Copy `<app>/android/key.properties.example` to `key.properties` and fill it in. Git ignores it.
3. iOS: join the Apple Developer Program, register each bundle id, and choose the team in Xcode.

Release bundles are refused without a key unless `KINAN_VERIFY_BUILD=1` is set, which is for test builds.

## Pictures of web and phone side by side

```bash
PORT=3999 node scripts/qa-apps-server.js        # invented data, local only
node scripts/qa-apps-web-shots.js
(cd reels && KINAN_QA_BACKEND=http://127.0.0.1:3999 KINAN_QA_OUT=/tmp/shots flutter test tool/qa/native_shots_test.dart)
python3 scripts/qa-apps-pair-shots.py /tmp/shots /tmp/shots/pairs   # needs Pillow
```

## If Maven Central answers 429

Shared build machines can be rate limited. Wait and retry, or point Gradle at a mirror in `~/.gradle/init.d/`, outside the repository.
