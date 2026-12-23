# 07 — Store readiness

**Neither store is ready.** Code-side policy compliance is in place; accounts, keys, builds and device tests are not.

| Requirement | Google Play | App Store |
|---|---|---|
| Physical goods paid outside IAP | ✅ Stripe PaymentSheet | ✅ guideline 3.1.3(e) |
| No stored value / points / gift cards | ✅ (scanner in CI) | ✅ |
| Guest browsing | ✅ | ✅ 5.1.1(v) |
| In-app account deletion | ✅ + web link | ✅ 5.1.1(v) |
| Sign in with Apple | n/a | ✅ code; ⛔ Apple service config |
| Minimal permissions | ✅ INTERNET (+FCM) | ✅ no full photo access |
| Privacy | ⛔ Data Safety form (owner) | 🟡 privacy manifest done; ⛔ App Store labels |
| targetSdk 36 | ✅ | n/a |
| Push | ⛔ Firebase project values missing | ⛔ APNs key + Firebase |
| Google sign-in | ⛔ client IDs empty | ⛔ client IDs empty |
| Signed build | ⛔ upload key | ⛔ certificate + profile, macOS |
| Real-device testing | ⛔ | ⛔ |
| Feature gaps vs PWA | 5 screens ❌, 3 🟡 (report 02) | same |

## Review risks
- Reviewers may ask why some website features (wallet, points, gift cards) are missing: they are left out on purpose for 3.1.3.
- An empty Google client ID would show a broken Google button: hide it or configure it before submission.
- Account-deletion screen mentions a leftover "refund balance" (backend `wallet_balance`): keep the wording.
