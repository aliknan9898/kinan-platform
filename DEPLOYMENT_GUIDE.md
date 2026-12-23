# Deployment guide

The server's release steps, checks and rollback are in `docs/RELEASE.md`. **A merge to `main` goes live within minutes** and needs the owner's approval each time.

## Order

1. Merge the server change first: Google sign-in in Admin, Warehouse and Reels needs it.
2. Smoke test: `npm run smoke -- https://kinan.shop`.
3. Install the test APKs on real phones and check sign-in, the camera (Warehouse) and the cart (Reels to Shop).
4. Upload to internal testing in Google Play and TestFlight. Publish only after that, with the owner's approval.

## Owner-only items

| Item | Where it goes |
|---|---|
| Google Play and Apple Developer accounts; app entries for the new ids `shop.kinan.warehouse` and `shop.kinan.reels` | the stores |
| Upload key per app | `android/key.properties` on the release machine, or GitHub environment `release` |
| `ANDROID_CERT_SHA256`, `APPLE_TEAM_ID` | Render |
| Sign in with Apple: enable it on the App IDs `shop.kinan.app`, `shop.kinan.reels`, `shop.kinan.ship` (one team, so one Apple ID stays one account) | `APPLE_BUNDLE_ID=shop.kinan.app,shop.kinan.reels,shop.kinan.ship` on Render, the Shop first. Without an app in the list, its button stays hidden |
| Apple key for Sign in with Apple, to revoke access when an account is deleted | `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` on Render |
| Firebase values, APNs key, `FCM_SERVICE_ACCOUNT_JSON` | `mobile/config/*.json` (public ids), Firebase, Render |
| Google client ids for the Shop app | `mobile/config/*.json`, Render |
| Store texts, screenshots, privacy forms | the stores. Warehouse must declare the camera |

Admin and Warehouse are for staff. Consider internal distribution (Managed Google Play, Apple Business Manager) instead of a public listing.

## Keep off for now

`SIGNUP_EMAIL_CODE=1`: the Shop phone app cannot enter the code yet, so password registration in the app would stop.
