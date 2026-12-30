# Changelog

## Unreleased (development branch)

### Added
- Shop app: Account → Preferences has a switch that stops or allows the weekly offers message. It is the same choice as in the website's bell.
- Admin → Shipping hub: shipping companies with their own lines, price lists and departures, one price comparison, stock by warehouse, cities of China without an address, and what to do now. How it works: `docs/LOGISTICS.md`.
- Kinan Ship: customers can collect parcels in one warehouse and send them in one box; the best line and the saving are shown.
- Emails for the steps that had only a phone notification (each one is off until an admin switches it on), and new messages for part of an order arriving, a parcel measured, sent, or near the end of free storage.
- Weekly offers: trending products and discounts in the app, and by email for customers who ask for it. Off until an admin switches it on. Customers stop the app message from the bell.
- Warehouse and orders: staff say who pays the import duty and tax of a box (Kinan, the customer, or not sure) when it leaves, and can correct it in Shipments. The customer’s “Shipment and customs” page then says it plainly. Nothing is guessed: without an answer the page still says customs may ask for payment.
- Shop website, orders: a “Shipment and customs” page shows what the total covers (duty, handling, tax), which items customs may still charge for, and a way to ask support before paying anyone. It repeats the figures stored at checkout; no price or tax calculation changed.
- Shop website, Saved items: products as cards, a filter for the ones that got cheaper, how much each is cheaper since it was saved, and Undo after removing one. Undo keeps the price it had when it was saved.
- Shop and Seller websites: the tab bar is a raised card that floats above the page, and the open tab is a pressed-out key in the colour of the app.
- Password fields for signing in and signing up (Shop, Seller, Admin, Warehouse) have an eye button that shows what was typed. It is hidden again on submit.
- French, German, Italian and Spanish in all six phone apps and on every web page, next to Arabic and English. The language follows the device and can be changed in Settings. How it works: `docs/LANGUAGES.md`.
- Admin → Customer cards: search and sort customers, and one card per customer with the Kinan ID, balance and its history, orders and addresses.
- Identity photos and details of closed shops can be erased automatically (`SELLER_ID_RETENTION_MONTHS`, off by default).
- Privacy Policy: Apple, WhatsApp, direct suppliers, email, AI, error and location providers, seller identity checks; Arabic text at `/privacy/ar`.
- Sign-in choices on the website and in the Shop, Reels and Ship apps: Google and Apple as buttons, Facebook and WhatsApp (6-digit code) as small icons under them. Each is shown only where the server has it set up. The same choices confirm the deletion of an account without a password (in the Shop app a phone account uses its SMS code).
- Kinan Warehouse and KINAN Reels phone apps for Android and iOS.
- Each app shows its own logo on the launch screen: Ship, Seller, Admin, Warehouse and Reels (iOS and Android).
- Delete account inside Reels and Ship, confirmed with the password, Apple or Google.
- Sign in with Apple in Reels and Ship on iOS, shown once the server lists the app.
- Continue with Google on iOS in Seller, Admin and Ship.
- `scripts/apps.sh` and `npm run apps:*`: check, build and run every phone app.
- Server test that follows one order and one account through every app.
- Local test server and side-by-side pictures.

### Changed
- `src/server.js` split by topic into `src/routes/`, `src/http/` and `src/jobs.js`; no change in behaviour (582 routes compared).
- Phone app documents moved to `docs/apps/`; `docs/README.md` lists every document.

### Fixed
- Cart and checkout (website and phone app): “nothing more to pay on delivery” is shown only when import charges of every item are included. A cart that mixes covered and uncovered items names the ones customs may charge for. No price changed.
- Warehouse: a courier label for a shop order is bought at most once. After a timeout or a restart the order waits for a check with the courier: staff enter the tracking number found there, or confirm that nothing is booked.
- Kinan Ship: a booking that needs attention can be saved as booked, with its tracking number and real cost, when the carrier did book it. Before, it could only be refunded.
- Kinan Ship: a booking cannot be entered by hand while its carrier purchase is running (it could be booked twice and the first label was lost). A purchase cut off by a restart is listed in Exceptions, and can be cancelled after a check with the carrier.
- The last unit of a typed-in product is kept for 30 minutes for the customer who is paying. If more is sold anyway, the order is listed in Exceptions, and a cancel gives back only the stock that was taken.
- NextSmartShip: units promised to one order are not counted for the next. A partly sent order stays open until the rest leaves, and it can no longer be refunded in full. The warehouse is asked before and after a cancel, so a part that has just left is seen.
- Parcels in different warehouses cannot be shipped as one box.
- Exceptions also lists failed deliveries of Kinan's own shipments, problems at NextSmartShip, SFC and ChinaDivision, Kinan Ship bookings that wait for a person, and extra shipping unpaid for 3 days.
- Kinan Ship: a carrier price in a currency without an exchange rate (for example HKD) is left out and never bought; it was counted as US dollars.
- One text with an unreadable character no longer stops every later save to PostgreSQL.
- Simultaneous requests can no longer spend the same wallet balance twice, or run two supplier actions on one order at once.
- A personal points code cannot be put on two unpaid orders; a failed PayPal batch is not reused as the reference of a later payout.
- A damaged local data file is reported instead of being replaced by an empty one.
- Settlement after weighing compares only the China warehouse part of the shipping price, on the price list of the order day. Supplier shipping, import duty, eBay orders and free replacements are left out, and nothing is settled when a parcel was not weighed.
- An order goes out from one warehouse only (own dock, NextSmartShip or SFC); double clicks and simultaneous updates no longer create a second order, label or shipment.
- NextSmartShip waits for the customer's approval when photo inspection was requested.
- A parcel scanned before its supplier number was known joins its order; a parcel cannot be linked to another customer's or a closed order.
- Shipping settings refuse an empty price instead of saving free delivery.
- See also `docs/apps/BUG_FIXES.md`.

### Merged
- 6-digit email confirmation for new customers, off by default.
