# Shipping hub

Admin → Orders & Fulfillment → **Shipping hub** (`#section/logistics`). Admins only. Companies, collection plans and weekly offers start switched off or empty. Step emails are off too: switch on the ones you want, one by one, in Step notifications. The new phone messages (part of an order arrived, parcel measured, parcel sent) are on from the first deploy and can be switched off there.

| Part | File |
|---|---|
| Companies, lines, price lists, departures | `src/ship/companies.js` |
| Prices of all companies in one list | `src/ship/quotes.js` (each company is its own provider, next to the API carriers) |
| Collection plans (many parcels, one box) | `src/services/collect.js` |
| Messages for every step, by app and email | `src/services/journey.js`, called from `src/notify.js`, `warehouse.js`, `storedShip.js`, `collect.js` |
| Weekly offers | `src/services/weeklyOffers.js` |
| Admin view: stock, cities, what to do now | `src/services/logisticsHub.js` |
| Warehouse addresses | `src/services/customerWarehouses.js` |
| Routes | `src/routes/logistics.js` |
| Pages | `public/assets/admin-logistics.js`, `public/assets/ship-collect.js`, `/catalogue` (weekly offers choice) |
| Tests | `test/logistics.test.js` |

## Companies and lines

- A company with a price list needs no API. Staff book it by hand in Admin → Kinan Ship and enter the tracking number.
- Removing or switching off a company or line never changes bookings already made: they keep their own copy of the offer.
- A line is offered only for a parcel recorded in one of our warehouses. The warehouse comes from the parcel's record, never from the request.
- DDP or DAP counts only with the contract or price list reference of the company. Without it customers see the offer but cannot book it.
- Price = first weight + started steps, on the higher of real and volume weight, + fuel % + one fixed fee per shipment. Yuan uses `config.cnyRate`, like Kinan's other buying costs.
- A price list past its end date is not offered. The hub warns 7 days before.
- Departure days and closing times are Chinese time. Delivery times are working days. Closed periods apply to every company.

## Warehouses in China

The city list is a checklist, not addresses. Add only an address whose company agreed in writing to receive parcels for Kinan customers. New ones are closed to customers until opened in Customer warehouses. `local_address` is the Chinese address sellers copy.

## Collection plans

`collecting → ready → combining → boxed → booked → shipped → delivered`. A plan is ready when the expected number arrived, the longest wait is over, free storage is about to end, or the box is full (20 parcels or 60 kg). When combining is free (Admin → Kinan Ship → Services), the box is requested automatically; otherwise the customer confirms the price. The customer always chooses the line and pays before anything is sent. Same gate as Kinan Ship: customers get in only when Kinan Ship opens to them.

## Weekly offers

Off until switched on. App: active customers who did not turn it off (the switch is in the shop's bell). Email: only customers who asked for it (`weekly_offers`), with an unsubscribe link and one-click header. One message per customer per week; discounts are the shop's own deals and end at midnight, Malta time.

## Before switching on

1. Real companies, contracts, price lists and departure days.
2. Warehouse addresses agreed with the companies, then opened.
3. The price of combining, and enough packaging in the warehouse.
4. Kinan Ship open to customers (`docs/KINAN_SHIP.md`).
5. A test email from Weekly offers.
6. The step emails you want, after checking the sending limit of the email account.

Parcels whose free storage ended before collecting was switched on get no "is ending" message.

Not included: the Flutter apps have no collection screen yet (their bell and push do show the new messages), and Libya keeps its own flow.
