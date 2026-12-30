# ChinaDivision warehouse

An additional China warehouse for chosen products, next to NextSmartShip and SFC. Client: `src/chinadivision/client.js`.
Rules: `src/services/chinadivision.js`. Page: Admin → ChinaDivision warehouse. The keys were tested on
2026-12-26 (sign-in and one read). No product, order or payment was ever sent. With the keys set and sending off, the page
shows **Keys added, sending is off**.

| Setting | Meaning |
| --- | --- |
| CHINADIVISION_APP_ID, CHINADIVISION_APP_SECRET | From the app in their developer portal. Enough to test the keys and read. |
| CHINADIVISION_WRITES | `true` allows registering products, sending and cancelling orders. Leave unset until a paid test parcel is agreed. |
| CHINADIVISION_WEBHOOK_TOKEN, CHINADIVISION_WEBHOOK_AES_KEY | From the app's subscription page. Address: `/webhooks/chinadivision`. Optional: orders are also read every 30 minutes. |

## What happens to an order

1. An admin chooses a product (added by hand, shipped from the warehouse), completes it, registers it and switches it on.
2. A paid order made only of such products is reserved. Nothing is bought and NextSmartShip does not get it.
3. A person presses **Send to ChinaDivision**. This is a real order: they have no test environment.
4. Status and tracking are read from them. The order becomes shipped once there is a tracking number and a status that
   clearly says it left. Their document lists no status names, so staff can also confirm it by hand (**It has left**).
5. A cancellation is sent to them first. If they refuse, nothing is refunded.

An unclear answer never leads to a second order: the order waits until it is found there or a person says it is not.

## Not possible with their API (read 2026-12-26)

- **Shipping prices.** Checkout prices do not come from ChinaDivision, and Kinan Ship cannot quote it.
- **Stock levels**, and announcing goods on their way. Use their portal.
- **Choosing the warehouse or the shipping method** of an order. Ask them how it is decided and what it costs.
- **A test environment.**

## Open points before the first real order

- Written permission to store and ship for KINAN's sellers. Seller products are not taken until then.
- Import VAT for the EU: with `EU_IOSS_NUMBER` set, orders up to €150 carry it as `sender_vat` (their error 20301 asks for it
  there). Above €150, or without the number, none is sent. Agree who declares and pays, and how the €2 per line fee is charged.
- Whether an address error (401xx-405xx, 407xx) always means that no order was created. The code treats it so: the order can be
  corrected and sent again. If it did exist, the second attempt gets 20006 (duplicate) and waits for a check.
- The currency of `freight`; until it is known the fee is shown but not booked as a cost.
- Which webhook signature they use. Their document describes two; both are checked.

EU orders (Malta included) need S-PID, NS-PID with supplier number, and M-PID for every product. An order without them
cannot be sent. They are customs declarations: enter what the supplier gives, never a guess.

## Goods bought in China and customers' parcels (not connected yet)

Customer services (inspection, combining, KINAN packaging) are built in `src/services/parcelCare.js` and work at any of our
warehouses. They do not call ChinaDivision: their API has no request for inspection or repacking and no announcement of
incoming parcels. Before their China warehouse is added under Admin → Customer warehouses, or used as the delivery address
of 1688 and Taobao purchases, they must answer (asked by email on 2026-12-26): the street address, how a parcel is matched
to KINAN and its customer, prices for inspection, repacking and combining, and who prints and stocks the packaging.
