# KINAN Shop — mobile app (Flutter)

Customer app for https://kinan.shop (iOS + Android). Rules: [`CLAUDE.md`](CLAUDE.md) · flavors:
[`docs/FLAVORS.md`](docs/FLAVORS.md) · backend gaps: [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).

```bash
flutter pub get
flutter analyze
flutter test
flutter run --flavor dev --dart-define-from-file=config/dev.json   # backend: `npm start` in the repo root (port 3000)
```
Flutter 3.50 / Dart 3.14. State: Riverpod. HTTP: Dio (`lib/core/network`). Tokens: flutter_secure_storage.
