# 06 — Test results (2026-12-13, commit `1117818`)

| Check | Command | Result |
|---|---|---|
| Static analysis | `cd mobile && flutter analyze` | **No issues found** |
| Unit + widget tests | `cd mobile && flutter test` | **146 passed, 0 failed** |
| Formatting | `dart format --line-length 140 lib test` | applied |
| Store compliance | `python3 mobile/tool/check_store_compliance.py` | passed (104 files) |
| Native config | `python3 mobile/tool/check_native_config.py` | passed |
| CI mobile | GitHub `mobile-ci` on `29a07b3` | `analyze-test` success; release build jobs skipped on push |
| Backend tests (local) | `npm test` | 590 tests: 571 pass, 6 fail, 13 skipped (before `1117818`) |
| Backend link test | `node --test test/native-push-links.test.js` | 5/5 pass after `1117818` (was failing on CI) |
| CI backend | GitHub `Tests` on `1117818` | **success** (all backend tests pass on CI) |

## The 6 local backend failures
- `test/native-push-links.test.js` (templates vs server): fixed by `1117818`.
- `src/kinan-ai/test/phaseTwo.test.js` and 4 tests in `test/weekly-catalogue.test.js` (PDF / catalogue): they **also fail
  on an unmodified `main` checkout** in this container and **pass on GitHub CI** (CI reported only the link test).
  They depend on the local environment; not caused by this branch, not investigated further.

## Visual comparison
PWA (Chromium, Playwright) vs app (Flutter test renderer) against the same local QA backend: 14 side-by-side images
in `reports/screenshots/`. Home, department, search, shop, product (light / Arabic / dark), cart (light / Arabic) and
the guest account page match in layout, colours, type and spacing; the differences are listed in report 02.
This is a **manual** comparison: there is no automated pixel-diff threshold yet.

## Not done
- No Android emulator / device run, no iOS run (see reports 04 and 05). Widget tests ≠ device proof.
- No integration / E2E test on a device; no performance trace on a device (Lighthouse is not used as evidence).

## N-01 • Android verification before core extraction

Flutter 3.50.3, JDK 21, Linux. Last lines verbatim below. Local Gradle init script disables release signing for verification only. No signing material, upload, distribution or device launch. SDK tool refresh reported a repository warning. The packages were already installed (platform-tools 37.0.3, platforms;android-36 rev 2, build-tools;36.0.0). Earlier attempts hit disk limits. The buyer APK retry followed a missing baseline profile directory. The seller builds were retried after freeing disk. See report 11 for deferred work.

```text
$ yes | sdkmanager --licenses
All SDK package licenses accepted.
$ sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"
Warning: Failed to find package 'platform-tools'
```

### mobile

```text
$ KINAN_VERIFY_BUILD=1 flutter build appbundle --release --flavor prod --dart-define-from-file=config/prod.json
Running Gradle task 'bundleProdRelease'...                        558.8s
✓ Built build/app/outputs/bundle/prodRelease/app-prod-release.aab (79.6MB)
$ python3 -I tool/check_merged_manifest.py
build/app/intermediates/merged_manifest/prodRelease/enableHcppInManifestProdRelease/AndroidManifest.xml:
   android.permission.ACCESS_NETWORK_STATE
   android.permission.INTERNET
   android.permission.NFC
   android.permission.POST_NOTIFICATIONS
   android.permission.USE_BIOMETRIC
   android.permission.USE_FINGERPRINT
   android.permission.VIBRATE
   android.permission.WAKE_LOCK
   com.google.android.c2dm.permission.RECEIVE
   shop.kinan.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION
Merged manifest permissions OK.
$ KINAN_VERIFY_BUILD=1 flutter build apk --release --flavor prod --dart-define-from-file=config/prod.json
Running Gradle task 'assembleProdRelease'...                       47.5s
✓ Built build/app/outputs/flutter-apk/app-prod-release.apk (77.4MB)
```

### seller

```text
$ KINAN_VERIFY_BUILD=1 flutter build appbundle --release --flavor prod --dart-define-from-file=config/prod.json
Running Gradle task 'bundleProdRelease'...                         39.8s
✓ Built build/app/outputs/bundle/prodRelease/app-prod-release.aab (72.1MB)
$ python3 -I tool/check_merged_manifest.py
build/app/intermediates/merged_manifests/prodRelease/processProdReleaseManifest/AndroidManifest.xml
android.permission.ACCESS_NETWORK_STATE
android.permission.INTERNET
android.permission.NFC
android.permission.USE_BIOMETRIC
android.permission.USE_FINGERPRINT
android.permission.VIBRATE
android.permission.WAKE_LOCK
com.google.android.c2dm.permission.RECEIVE
shop.kinan.seller.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION
Seller merged manifest permissions OK.
$ KINAN_VERIFY_BUILD=1 flutter build apk --release --flavor prod --dart-define-from-file=config/prod.json
Running Gradle task 'assembleProdRelease'...                       42.8s
✓ Built build/app/outputs/flutter-apk/app-prod-release.apk (68.7MB)
```
