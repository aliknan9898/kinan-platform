# KINAN unified redesign • staged rollout

This branch extends existing routes and Flutter clients. Admin is a separate Flutter app. Keep design/KINAN_DESIGN_TOKENS.json and design/originals as design inputs. Run node scripts/kinan-assets.js after replacing approved originals. Never derive financial values, role names, translations or fonts from mockups.

## Identity configuration

1. Use a separate staging OAuth project and a temporary database. Check for duplicate normalized emails, existing Google subjects, suspended accounts, official store ownership, legacy ADMIN_GOOGLE_EMAILS and other administrators. Resolve conflicts manually with the account holder. Never auto-merge records.
2. Set OWNER_EMAIL on the server to the approved primary Google address supplied privately by the owner. Never include the address as a client grant. An empty setting retains legacy behavior. Configure PUBLIC_BASE_URL for the target origin, GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server. Register the exact web redirect URI, e.g. https://kinan.shop/auth/google/callback. Use a separate staging callback. Restrict consent domains and test users. If Firebase is used, enable Google and authorize the corresponding domains. The server verifies Google credentials directly.
3. Register Android package IDs shop.kinan.app, shop.kinan.seller, shop.kinan.ship and shop.kinan.admin with corresponding .dev and .staging variants where needed. Verify SHA-1 and SHA-256 using Gradle signingReport and Play App Signing. Register actual Xcode bundle IDs per build. For Shop configure GOOGLE_SERVER_CLIENT_ID with the web client ID in private build defines, verify the reversed iOS scheme, server GOOGLE_IOS_CLIENT_ID, GOOGLE_ANDROID_CLIENT_ID and APPLE_BUNDLE_ID. Keep Apple and Google equally prominent on iOS.
4. Test Seller, Ship and Admin browser handoffs on both mobile platforms. Check kinanseller://signin, kinanship://signin and kinanadmin://signin with cold and warm starts. Require S256 PKCE. Reject replay, expired codes and incorrect verifiers. Do not copy cookies or bearer tokens between apps.
5. Verify the approved identity via Google on each surface. Verified email and stable Google subject bind one active account. Old sessions must fail. First Seller access may create a store if no official or linked shop exists. Validate this against staging data before rollout. Test an unrelated buyer, seller, warehouse worker and restricted operator against direct API requests. Verify revocation, neutral No access, read-only View and separate financial rights.

## Release gates

- Run npm test and flutter analyze / flutter test in mobile, seller, ship and admin. Run the existing store compliance scripts. Test signed Android and iOS builds on devices and validate OAuth callbacks with live staging credentials.
- Check every critical route in Arabic and English, light and dark, keyboard and screen reader, enlarged text, offline and denied states. Confirm Shop guest browsing, no web-only benefits in native Shop, conditional duty inclusion, six marketplace stages, seller address isolation and supplier price redaction.
- Remaining acceptance work includes screen-by-screen visual parity, signed device and warehouse scanner checks, OAuth staging, accessibility certification and testing financial workflows beyond wallet adjustments. Keep the existing web tools available.

## Admin acceptance checks

- Compare orders against the preceding 30 days. No percentage is shown for an empty baseline. Filter orders by status and supplier payment SLA. Match the exception queue's six-hour warning window. Unknown deadlines remain unclassified. Refresh for current results. This does not measure customer delivery SLAs.
- Review seller documents with separate View and Manage accounts. Reject with a reason or approve a submitted record. If the submission changes, reload before deciding. Never attach identity screenshots to support tickets.
- Wallet pages use a 100-row offset with local page search. Check adjacent pages on a staging fixture. Changes require Manage and a matching current balance and currency from the new clients. Test stale updates and overdrafts. An expected balance is not an idempotency key. Reconcile the ledger after any network failure before retrying.
- Native adjustments apply only to GBP, EUR and LYD source balances. Other balances receive a read-only GBP estimate when an FX rate is available. Do not book an estimate as a ledger amount.
- Do not merge until reviewed. Main automatically deploys. No production settings are changed by this patch. For rollback revoke privileged sessions, restore the reviewed release and review legacy admin grants before reverting identity configuration. Preserve identity bindings. Never clear subjects to work around a conflict.
