# KINAN Warehouse (Flutter)

The warehouse team's app: receive supplier parcels (camera, Bluetooth/USB scanner or typing), store them on shelves,
link unmatched parcels to orders, take inspection photos, and record shipments.

Tabs: Dashboard · Receive · Scan · Inventory · Dispatch. Settings (language, theme, sign out) open from the gear.

```bash
flutter pub get
flutter run --flavor dev --dart-define-from-file=config/dev.json   # against `npm run demo` (emulator: 10.0.2.2:3000)
flutter test
```

Backend routes: `/api/warehouse/*` in `src/server.js`, logic in `src/services/warehouse.js`.
