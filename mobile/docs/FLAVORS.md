# Flavors (dev / staging / prod)

| Flavor | Android applicationId | iOS bundle id | Define file |
|---|---|---|---|
| dev | `shop.kinan.app.dev` | `shop.kinan.app.dev` | `config/dev.json` |
| staging | `shop.kinan.app.staging` | `shop.kinan.app.staging` | `config/staging.json` |
| prod | `shop.kinan.app` | `shop.kinan.app` | `config/prod.json` |

```bash
flutter run --flavor dev --dart-define-from-file=config/dev.json
flutter build appbundle --flavor prod --dart-define-from-file=config/prod.json
flutter build ipa --flavor prod --dart-define-from-file=config/prod.json
```

`lib/core/config/app_config.dart` validates the defines at start-up and compares FLAVOR with the native `--flavor`
(`appFlavor`); a mismatch shows a configuration error instead of starting the app.

## Android — done
`android/app/build.gradle.kts` → `productFlavors` (dimension `environment`), `applicationIdSuffix`, per-flavor app
name. `src/dev/` adds a network security config that allows plain HTTP to `10.0.2.2` / `localhost` (dev only).

## iOS — finish on a Mac (Xcode), not done yet
Flutter needs one Xcode scheme per flavor and build configurations named `<Debug|Release|Profile>-<flavor>`. Editing
those by hand without Xcode is unsafe, so Phase 1 ships the settings and these steps:

1. Open `ios/Runner.xcworkspace`. Project **Runner** → Info → Configurations: duplicate Debug, Release and Profile
   for each flavor → `Debug-dev`, `Release-dev`, `Profile-dev`, `Debug-staging`, …, `Profile-prod` (9 in total).
2. For each new configuration, set the Runner target's base configuration file:
   `Debug-<f>` → a new `ios/Flutter/Debug-<f>.xcconfig` containing
   `#include "Debug.xcconfig"` and `#include "flavor-<f>.xcconfig"` (Release/Profile likewise with
   `Release.xcconfig`). `ios/Flutter/flavor-<f>.xcconfig` already sets `PRODUCT_BUNDLE_IDENTIFIER`,
   `APP_DISPLAY_NAME` and `FLUTTER_FLAVOR`.
3. Product → Scheme → Manage Schemes: duplicate **Runner** into shared schemes `dev`, `staging`, `prod`; point each
   action (Run/Test/Profile/Analyze/Archive) at the matching `-<f>` configuration.
4. `Info.plist`: `CFBundleDisplayName` = `$(APP_DISPLAY_NAME)`.
5. Check: `flutter run --flavor dev --dart-define-from-file=config/dev.json` on a simulator shows the DEV banner and
   bundle id `shop.kinan.app.dev`.

Until then the iOS project builds as `shop.kinan.app` (no flavor). `PrivacyInfo.xcprivacy` is already in the Runner
target's resources.
