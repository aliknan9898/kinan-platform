# TASKS — five Android apps (branch feat/five-apps-warehouse-demo-20261222)

Owner decisions (2026-12-22): keep the 4 existing apps and their ids, add Warehouse; keep the approved colours and
fonts; no wallet in the Shop app.

## Done
- [x] Backend: app-scoped sign-in for staff apps (`STAFF_APP` in src/auth.js); Ship app sends `app: ship`
- [x] Demo seed (`scripts/demo-seed.js`), one-command demo backend (`npm run demo`), `.env.demo.example`
- [x] Warehouse accent in the design tokens (#7A3E0B), regenerated `kinan_tokens.g.dart`
- [x] Warehouse Flutter app (`warehouse/`): sign-in, 5 tabs, scanning, receive, inventory, dispatch, EN/AR, light/dark
- [x] Warehouse tests (10) and CI workflow (`.github/workflows/warehouse-ci.yml`)
- [x] Dev-flavor local HTTP (10.0.2.2/localhost only) for Seller, Ship, Admin, Warehouse
- [x] `scripts/build-apks.sh` (`npm run build:apks`) → `dist/android/KINAN-*.apk`
- [x] Docs: `docs/FIVE_APPS.md`

## Open (need the owner or more work)
- [ ] Install all five on an emulator/phone and walk the workflow (no emulator in the build container)
- [ ] Seller: import by URL and Taobao connect in the app (today on the website)
- [ ] Production signing keys and store registration of `shop.kinan.warehouse` (owner approval)
- [ ] Warehouse staff accounts for real employees (created by the owner in Admin)
