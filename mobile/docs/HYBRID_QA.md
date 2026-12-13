# Hybrid storefront QA

Use disposable accounts and fixtures on a local or isolated staging host. Match API_BASE_URL and WEB_BASE_URL. Dev uses 10.0.2.2:3000 on Android and localhost:3000 on iOS. Use a test Firebase project and Stripe test keys only. Never point a test checkout at production. Run both platforms with the corresponding flavor and config. Record simulator model, OS, commit and result for each step. No device evidence is included yet.

1. Capture the installed PWA and app at 390 logical pixels with the same locale, viewport, seed data, theme and font scale. Compare header, safe areas, product, cart, payment and Account side by side. Repeat in Arabic RTL and dark mode. Check install prompts in the browser only.
2. Launch offline and retry, then reconnect. Confirm the storefront appears, without duplicate navigation. On a slow connection verify splash dismissal within six seconds. Test pull-to-refresh before, during and after a dialog.
3. Sign in, terminate and reopen. Check session persistence. Try Deliver to with location denied and allowed. Search by text, camera and gallery. Test cancellation. Share the result. Add a product to the cart.
4. Choose a new card. Cancel and check that the unpaid view remains. Try Stripe test cards 4000 0000 0000 0002 (decline), 4000 0025 0000 3155 (authentication) and 4242 4242 4242 4242 (success), with future expiry and test CVC. Verify one confirmed paid order and haptic feedback. On eligible hardware repeat with Apple Pay sandbox and Google Pay TEST. Verify saved card and wallet separately.
5. Check Orders, tracking, invoice PDF sharing and a return with photos. Open two different delivered orders, revisit the second and verify no duplicate review request. OS quotas may suppress the prompt.
6. Verify gift-card purchase visibility with the flag enabled and disabled, then check balance, redemption and normal browser behavior in both cases.
7. Test notification denial and opt-in. Tap test order and product notifications cold and warm. Exercise verified links for /p/id, /s/id, /orders/id, /x/id, /deals, /giftcards and /shop. Check external links, phone, SMS and mail. Android Back traverses history then minimizes on Home.
8. Interrupt networking during browsing, restore it, then sign out. Verify device deregistration precedes logout and the signed-out state survives restart.
9. Attach Android and iOS recordings plus paired screenshots to the draft PR after redacting account details. Use physical devices for camera, push and wallet checks unavailable on simulators. Record unsupported cases separately.
