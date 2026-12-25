# Bug fixes

| Problem | Cause | Fix | Test |
|---|---|---|---|
| Google sign-in did not return to Admin, Warehouse and Reels apps | The server's list of known apps lacked them | `google.knownApp` | `test/warehouse-reels-google-signin.test.js` |
| No Google sign-in on iOS in Seller, Admin, Ship | The return link was read by Android-only code | Shared `kinan_device/browser_sign_in.dart`, URL schemes on iOS | each app's sign-in tests, run for both platforms |
| Reels web: a guest's taste could exceed what the server reads | Everything was sent | `guestForFeed()` sends the newest part | `test/reels.test.js` |
| Reels web in Arabic: progress bars and shop name mirrored | Right-to-left inherited | Fixed direction in `public/assets/reels.css` | pictures |
| Reels app: a feed that restarted opened in the middle (after sign-in or a search) | The page position outlived the old list | Each feed run is a new page view | `reels/test/features/feed_test.dart` |
| Reels app: double handle on sheets, gap beside the cart button | Theme handle plus own handle; fixed flex | `sheets.dart`, `reel_view.dart` | pictures |
| Reels app: a guest's cart did not join the account at sign-in | Nothing listened outside the cart | Feed screen listens to the cart | `reels/test/features/feed_test.dart` |
| Shop shell check failed | It looked for the tracking link's old address | `/shop#/track` | `scripts/shop-shell-check.js` |
| `.env.example` lacked 157 settings the server reads | Added without documentation | Listed, commented out, no values | `test/storefront.test.js` |
| `scripts/apps.sh check` could print `ok` for a package whose analysis or tests failed | bash ignores `set -e` inside an `if` | Steps joined by `&&`; every app checked again | a broken import now gives `FAIL` |
| Deleting an account left Reels interests and likes, and the first name on product questions | `deleteAccount` did not know these collections | `reels.forgetUser`; questions show “Kinan customer” | `test/mobile-api.test.js` |
| Errors after leaving an order or the seller home before the server answered (Sentry TAOBAO-PLATFORM-1, -2); a message could go to the previous order | The late answer was written into the page open by then | Each answer keeps its own element and is dropped once that is gone (Shop, Admin, Seller) | `test/late-answers.test.js` |
| Error after leaving a product before its questions loaded (Sentry TAOBAO-PLATFORM-6, -8); late reviews, delivery dates or a question form could land on the next product | Same cause, on the product page | Each answer is written only into its own product's element | `test/late-answers.test.js` |
