# Owner sign-in across the four KINAN apps — setup

One identity: the owner's Gmail (`OWNER_EMAIL`). Nothing about it is in the code or in the apps; the server decides.

## How it works (server)
- `OWNER_EMAIL` (and `ADMIN_EMAIL`, `ADMIN_GOOGLE_EMAILS`) form the owner allowlist (`src/config.js`).
- An account is the owner (`auth.isOwner`) only when its address is on the allowlist AND it is proven: the admin
  account created with `ADMIN_EMAIL` + `ADMIN_PASSWORD`, or an account Google has confirmed (`email_verified: true`,
  linked by Google `sub`). Typing the owner's address into a sign-up form gives nothing.
- Linking: the first Google sign-in on the owner address attaches the Google `sub` to the existing admin account
  (never a second account). After that, both Google and the admin password open the same account. A different Google
  account on the same address is refused (`Google account mismatch`). Owner-address accounts other than the admin
  account lose any password on first link (`secureOwnerLink`) — they sign in with Google.
- Rights per app (`auth.requireRole`): Admin — `owner`, Manage on all 20 sections (`publicUser().access`), staff
  pages; Seller — runs the Kinan store, already approved (regular sellers keep every review/ID gate); Ship — staff
  preview; Shop — normal customer (the native Shop app's store rules still apply: no wallet/points/gift cards).
- Protection: only the owner can create a password-reset link for an owner account; the team page never lists,
  suspends or deletes the owner; account deletion refuses the owner.
- Native apps send the Google ID token to `POST /api/auth/google/native` with `app`: `shop` | `seller` | `ship` |
  `admin`. Admin accepts only the allowlist (staff use e-mail + password); Seller signs existing sellers in only.

## Steps for the owner (nothing here has been changed in production)
1. **Render → Environment** (production change — owner only): add `OWNER_EMAIL=<owner Gmail>`. Keep `ADMIN_EMAIL`
   as it is. Redeploying applies it.
2. **Google Cloud Console → APIs & Services → Credentials** (same project as the website's `GOOGLE_CLIENT_ID`):
   - Web client (already used by kinan.shop): Authorized JavaScript origins `https://kinan.shop`; redirect URI
     `https://kinan.shop/auth/google/callback`.
   - One **Android** OAuth client per app and flavor you will ship: package `shop.kinan.app`, `shop.kinan.seller`,
     `shop.kinan.ship`, `shop.kinan.admin` (add `.dev` / `.staging` for test builds) with the SHA-1 of the signing
     key. Get it with `cd android && ./gradlew signingReport`, and from **Play Console → App integrity → App signing**
     (both the upload key and the Play app-signing key). Add SHA-256 too where Firebase asks for it.
   - One **iOS** OAuth client per app: bundle ids `shop.kinan.app`, `shop.kinan.seller`, `shop.kinan.ship`,
     `shop.kinan.admin`. Put each one's *reversed client id* in that app's `Info.plist` URL schemes and its client id
     in the app's `config/<flavor>.json` (`GOOGLE_IOS_CLIENT_ID`).
   - Render: `GOOGLE_IOS_CLIENT_ID` = the iOS client ids, comma-separated; `GOOGLE_ANDROID_CLIENT_ID` = the web
     client id used as `serverClientId` by the Android apps (the ID token's audience).
   - OAuth consent screen: app name KINAN, support e-mail, authorized domain `kinan.shop`; publish it (Production).
3. **Firebase** (push notifications only; sign-in does not need Firebase Auth): add each Android package / iOS
   bundle id above to the Firebase project with the same SHA-1/SHA-256, download `google-services.json` /
   `GoogleService-Info.plist` per app and flavor. These files hold public identifiers, not secrets, but keep them out
   of public repositories.
4. **Apple** (Shop app only): Sign in with Apple capability on `shop.kinan.app`; Render `APPLE_BUNDLE_ID` and, for
   revocation on account deletion, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`.

## Verified by tests (`test/owner-auth.test.js`, local signing key, no network)
Google in the Admin app links to the password admin account (one account, Manage on 20 sections); the same identity
opens Seller (Kinan store), Ship (preview) and Shop; unverified e-mail or another Google account on the owner address
is refused; a password sign-up on the owner address gets no rights; another admin cannot reset or suspend the owner.
Not verified here: real Google / Apple tokens on devices (needs the console setup above).
