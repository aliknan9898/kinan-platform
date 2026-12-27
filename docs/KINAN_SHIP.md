# Kinan Ship

Carriers, what each can do and what it still needs: [KINAN_SHIP_CARRIERS.md](KINAN_SHIP_CARRIERS.md).

Public shipping broker: enter one shipment, compare price and speed between carriers, then book. It works for Kinan orders
and for anyone else (for example a customer in the UK sending a parcel to Malta). The China warehouse app (`/warehouse`)
stays as it is, as the internal staff screen.

## Stage 1 (this branch)

| Part | File |
|---|---|
| Comparison engine: validation, charged weight, margin, door to door + DDP filter, sorting | `src/ship/quotes.js` |
| Duty and tax estimate, DDP rules, currency conversion | `src/ship/ddp.js` |
| Live carriers: EasyPost, DHL Express, Aramex | `src/ship/easypostProvider.js`, `dhlProvider.js`, `aramexProvider.js`, `live.js` |
| Example carriers and prices (no network) | `src/ship/demoProvider.js` |
| Page, styles, script, Arabic | `public/ship.html`, `public/assets/ship.css`, `ship.js`, `i18n-ship.js` |
| Tests | `test/ship.test.js`, `test/ship-ddp.test.js` |

Nothing is stored, booked or paid. City and postcode are used for the comparison only.

**Who can open it:** customers see an "opening soon" page on `/ship` (`public/ship-soon.html`, no prices) and get 404 on `/api/ship/*`. An admin can switch on the staff preview in Admin → Kinan
Ship; signed-in admin, procurement, finance, support and warehouse accounts can then open `/ship`. There is no switch that opens
it to customers while only example carriers exist. On a development machine:

```bash
KINAN_SHIP_MODE=demo DATA_DIR=/tmp/kinan-ship npm start   # open to everyone on this machine: http://localhost:<PORT>/ship
```

**Admin → Kinan Ship** (`public/assets/admin-ship.js`, `src/ship/settings.js`, admins only, changes are in the audit trail):
staff preview, profit, carrier services on/off, and a price check that shows cost, profit and customer price.

**Prices** are whole EUR cents. Profit is the higher of a percentage and a minimum per shipment, both 0 until an admin sets them.
Cost and profit are returned only to admins. Charged weight is the higher of real weight and volume (cm3 / 5000) for each parcel,
in half-kilo steps.

**Customs notice** appears for every route except inside one country or between EU countries. It does not handle special
territories (for example Northern Ireland, the Canary Islands or Livigno); the live provider must decide those.

## Incoterms and customer shipping instructions — per offer

Owner clarification (26 December 2026): the shipping type is a property of the **specific service/quote offer**, not of the carrier company. A carrier may return multiple services with different customs arrangements. Never label every service from a carrier as DDP merely because that carrier can offer DDP on some routes.

- Show the actual Incoterm or shipping type returned and verified for each offer: for example `DDP`, `DAP`, or `EXW`. Preserve other supported Incoterms when the provider supplies them.
- Show `DDP` only when the exact account + service + origin/destination route confirms duties and taxes are prepaid or billed to KINAN under an eligible arrangement. A tax estimate or carrier brand is not evidence of DDP.
- If the provider does not supply enough evidence to classify the offer, show a neutral `Shipping terms unconfirmed` state. Do not silently default to DDP or DAP.
- Display a clear customer-facing explanation beside every offer and again before payment. The explanation must state who is responsible for import duty, VAT/tax, customs clearance and any amount payable on delivery, based on verified offer data.
- DDP customer text: duties/taxes and the included clearance charges are paid or billed to KINAN for this service; the recipient should not be asked to pay those covered import charges on delivery. Do not promise that unrelated charges, prohibited-goods penalties or carrier corrections are covered.
- DAP customer text: the displayed shipping price excludes import duty/tax and any receiver-side clearance/handling charges not explicitly included. Customs or the carrier may collect these from the recipient before delivery.
- EXW customer text: the price covers only the explicitly stated EXW scope. The customer must arrange and pay for the remaining collection, export, main-carriage and import steps that are not included. Do not present EXW as door-to-door.
- For any other term, generate the explanation from the actual service scope and named payer; if that cannot be established, block checkout until clarified.
- Keep the offer's term, payer, included/excluded charge components, evidence/source and route together in the stored quote so the checkout page, booking, email, invoice and admin view all use the same immutable snapshot.

The current blanket assumption that every KINAN Ship offer is DDP is superseded by this owner clarification. Keep the existing provider-specific facts and safeguards below, but expose DDP only on an offer whose exact service and route qualify. Preserve MaltaPost's documented drop-off and DAP behavior.
### Implementation (`src/ship/terms.js`)

- A provider states the terms of one row as `terms: { incoterm, evidence: { source, field, value } }`. Without both, the offer is
  `unconfirmed`: it is shown with "Shipping terms unconfirmed" and `POST /api/ship/bookings` refuses it (409). Old flags (`ddp`, `dap`) prove nothing.
- The snapshot (`option.terms`: status, Incoterm, basis, payer, included, excluded, evidence, route, service, time) is stored with the
  quote and copied into the booking. Payment page, emails, push, invoice, Admin and warehouse read that copy. Customers do not get the evidence.
- The page sends back the Incoterm the customer read; a different one is refused. DAP needs `accept_duties`, EXW needs `accept_exw`.
- DHL and EasyPost bookings ask the carrier again first. When the carrier no longer confirms the same terms, nothing is bought and the booking goes to `attention`.
- Without a customs border nothing is due on import (`basis: no_customs`). The API keeps `incoterm: DDP` there; the customer reads "No customs charges on this route".
- A prepaid-tax number (EU IOSS, UK VAT) alone does not make an offer DDP: it is not the carrier's confirmation, and it does not turn a DAP offer into DDP.
- `door_to_door` is true only when the provider confirms the collection. EasyPost and Aramex rates do not.
- Bookings made before this change have no snapshot and keep showing what they were sold as.

| Provider | What counts as proof across a customs border |
|---|---|
| DHL Express | `DD` in `products[].detailedPriceBreakdown[].breakdown[].serviceCode` (VERIFY with the first real answer) |
| Aramex | `ARAMEX_DDP=1` and the route in `ARAMEX_DDP_ROUTES` (for example `AE-SA,AE-KW`), set only after Aramex confirms it |
| EasyPost | `incoterm` on the individual rate. Its documented Rate object has none, so these offers are unconfirmed today |
| Easyship | `incoterms` on the individual rate (`DDU` is shown as DAP) |
| Eurosender | none: unconfirmed |
| MaltaPost | drop-off; DAP outside the EU by the carrier's own rule |
| NextSmartShip | none: reference prices read by hand, price check only |

Not changed here: the shop's own warehouse labels (`services/couriers.js`) and the partner API (`publicApi/services/shipping.js`)
still use the older rules.

## Door to door and customs responsibility

Door-to-door is a separate service attribute from the Incoterm. A service can be door-to-door DAP; it must not be relabelled DDP. An offer may be shown only when its collection/delivery scope matches what the customer is being promised. Drop-off services must explicitly say where the sender hands over the parcel.

For DDP, the carrier account, service and route must demonstrate that duties/taxes can be billed to KINAN, or a valid prepaid-tax scheme applies. Record the evidence and responsible payer. Do not advertise DDP for a destination until tax registration, customs process, brokerage charges, product restrictions and carrier account permissions have been verified. Estimates are not proof of a DDP service.

Duty and tax estimates are ordinary-goods estimates. The real charge depends on the HS code and customs assessment. If KINAN promises DDP, the commercial policy must say who absorbs any difference between estimate and actual carrier/customs charges.

## Live carriers (connected through their APIs)

A live provider is used as soon as its settings are present; the demo carriers are then no longer shown (except with
`KINAN_SHIP_MODE=demo`). Quotes only: nothing is booked or paid.

| Provider | Carriers | Settings | Customs terms |
|---|---|---|---|
| `easypostProvider.js` | Every carrier enabled in the EasyPost account: USPS, UPS, FedEx, DHL Express, DHL eCommerce, DPD, Canada Post, Purolator, Australia Post, Parcelforce … (100+) | `EASYPOST_API_KEY` | Per returned rate/service and route; DDP only when the exact offer qualifies |
| `dhlProvider.js` | DHL Express, any country to any country | `DHL_API_KEY`, `DHL_API_SECRET`, `DHL_ACCOUNT` (`DHL_TEST=1`) | DDP only for the verified Duties & Taxes Paid service (`DD`) |
| `aramexProvider.js` | Aramex (Gulf, Middle East, North Africa…) | `ARAMEX_USERNAME`, `ARAMEX_PASSWORD`, `ARAMEX_ACCOUNT`, `ARAMEX_PIN`; `ARAMEX_TRANSIT_DAYS` (default 2-5) | DDP only with verified account and route configuration (`ARAMEX_DDP=1` + `ARAMEX_DDP_ROUTES`) |
| `eurosenderProvider.js` | Eurosender couriers (shown as "Eurosender": the API gives no courier name) | `EUROSENDER_API_KEY` (`EUROSENDER_TEST=1` sandbox, `EUROSENDER_PAYMENT`) | Use only the term actually supported by the returned offer; never infer DDP |
| `easyshipProvider.js` | Couriers enabled in the Easyship account | `EASYSHIP_API_TOKEN` (scope `public.rate:read`), `EASYSHIP_CATEGORY` | Use DDP only when Easyship's exact rate says DDP |
| `sendcloudProvider.js` | European carriers in the Sendcloud account, sent from AT, BE, DE, ES, FR, GB, IT, NL | `SENDCLOUD_PUBLIC_KEY`, `SENDCLOUD_SECRET_KEY`; labels only with `SENDCLOUD_LABELS=1` | DAP / DDU only when the exact option says so; DDP is never confirmed |
| `maltapostProvider.js` | MaltaPost, from Malta to every country it has a price for, except the USA | `MALTAPOST_API_KEY`; `MALTAPOST_TRANSIT_LOCAL` (1-3), `_EU` (3-10), `_WORLD` (7-20): Kinan's estimates | EU routes may qualify as no-import-customs routes; outside the EU DAP, receiver may pay duties/taxes |

Prices in other currencies are converted to EUR at today's rate (`ddp.toEurMinor`, rounded up). Offers without a transit
time are left out. Live offers can be switched off in Admin → Kinan Ship after they appear in a price check.

VERIFY before opening to customers: EasyPost rating with city + postcode only, and the exact rate's Incoterm; DHL account allowed to ship from other countries (import / third-country) with service DD; Aramex DDP on the account.

The shop's own shipments (warehouse screen, `services/couriers.js`) must apply the same per-service customs-term rule. DHL labels booked with `DD` can be marked DDP only when the booked service and route confirm duties/taxes billed to KINAN. EasyPost must preserve the selected rate's Incoterm. Any rate that leaves duties to the customer must be presented as DAP (or its actual verified term), not silently converted to DDP. Aramex DDP requires verified `ARAMEX_DDP=1`.

## Logo and colour

Approved by the owner on 15 December 2026: the original KINAN bag logo with the green changed to navy `#10264D`; white and gold
stay the same. Files in `public/assets/`: `logo-ship.png`, `icon-ship-192/512.png`, `icon-ship-maskable-512.png`,
`apple-touch-icon-ship.png`, `favicon-ship-48.png`. The page's buttons use the same navy (`ship.css`).

## Downloads

Each app has its own page: `/download` (Kinan Shop, linked from the homepage), `/download/seller` (linked from the seller page) and `/download/ship` (linked from the Kinan Ship page). Customers are sent from `/download/ship` to the opening-soon page until it opens.

## Adding a provider

Create `src/ship/<name>Provider.js` exporting `{ id, services(), quote(shipment, { signal }) }`, return the rows described at the top of
`quotes.js`, and add it to `providers()`. Each provider has 8 seconds; one that fails is left out.

## EasyPost connection check

`src/ship/easypostCheck.js` runs once 20 s after start-up when `EASYPOST_API_KEY` is set (`EASYPOST_SELFCHECK=0` turns it off)
and on demand at `GET /api/admin/ship/easypost-check` (admin). It lists the carrier accounts and asks for DDP rates
London → Riyadh / Berlin / New York (2 kg, €60 books; nothing is bought) and logs lines starting `[easypost-check]`:
key mode (test/production, from the prefix only), carriers, offers that could be booked, offers that could not (terms unconfirmed or no collection)
and EasyPost's own notes on carriers that gave no rate. When EasyPost gives no delivery time for a DDP carrier's rate, the
carrier's typical range is shown (DHL Express 2–5, FedEx/UPS 2–6 working days) instead of dropping the offer.

## Stage 2: Eurosender and Easyship (quotes)

Code is ready and tested with stubbed answers built from the public documentation; it has not been run against either
service. Bookings for these offers are made by hand at the carrier, then the tracking number is entered in Admin.

VERIFY with real keys before opening: Eurosender's `edt` format and gross price; Easyship's address needs (the form has no
street or state, so the city is sent), item categories, pickup option names and whether `total_charge` contains duties;
written permission from both to resell to Kinan Ship's customers.

## Stage 3: booking and payment (this branch)

Code: `src/ship/bookings.js`; routes in `src/routes/ship.js`; Stripe in `src/payments/stripe.js` (`shipCheckout`).

1. `POST /api/ship/quotes` stores the shown offers as a quote (`shq_…`) for 30 minutes and returns `quote_id`, `expires_at`.
   The customer pays the price that was shown; it is never recomputed from the browser.
2. The customer picks an offer and fills sender and receiver (name, phone, email, address, postcode) and confirms
   the terms and that the parcel has no prohibited goods. `POST /api/ship/bookings` creates a booking `KS…` (`pending_payment`) and a Stripe Checkout session (EUR). The quote is used once.
3. Access to a booking is by its reference plus a random token (`#t=` in the return link; only a SHA-256 hash is stored).
4. Stripe webhook (`payment_intent.succeeded` with `metadata.ship_booking_id`) → `paid`. Wrong amount or currency
   → automatic refund. The return page also checks the session (`refreshPayment`). Unpaid bookings expire.
5. Staff (Admin → Kinan Ship → Bookings) book the carrier: manually (tracking + https label link) or automatically
   through EasyPost (`EASYPOST_LABELS=1`; refused if the carrier price rose more than 10%; never buys twice; an unclear
   purchase goes to `attention` and must be checked at the carrier before a refund).
6. `booked` → `delivered`. Cancel: unpaid → `cancelled`; paid → `refunding` → `refunded` (Stripe refund, idempotent).

Invoice (`src/ship/invoice.js`): a PDF in one language — the customer's (Arabic right to left, or English; saved with the booking as
`lang`, the page passes `?lang=`), available once paid — sender, receiver, route, carrier, delivery time, parcels, goods declared for customs, tracking, charges (shipping, import duty, import tax, clearance),
total, payment or refund, company details. Emailed to the sender on payment and downloadable from the booking page and
Admin. The company stamp is printed only for KINAN COMMERCE LTD (company no. 17613327) and only on a real card payment;
demo payments say "DEMO — not a tax invoice" and have no stamp. No VAT is shown unless `VAT_NUMBER` is set.

Statuses: `pending_payment`, `paid`, `booking`, `booked`, `delivered`, `attention`, `refunding`, `refunded`, `cancelled`, `expired`.
Without a Stripe key the page shows a demo "Pay (demo)" button; a demo quote cannot be paid with a live key (409).

DHL Express booking (`bookDhl` in `src/ship/bookings.js`, `createShipment` in `src/ship/dhlProvider.js`, only with
`DHL_LABELS=1` and the MyDHL keys): the button "Book DHL: label + collection" re-quotes (stops above +10%), books with
`DD` (duties and taxes billed to KINAN's account), asks DHL to collect from the sender (`pickup.isRequested`) and stores
the label PDF and DHL's commercial invoice (`ship_docs`). Staff open them in Admin (`/label`, `/customs-invoice`); the
customer gets the label from the booking page. The sender receives a "booked" email with the tracking number and the DHL
collection number. A failed or unclear booking goes to `attention` with DHL's own message and must be checked in
MyDHL before a refund.

DHL live tracking (`src/ship/dhlTracking.js`, `DHL_TRACKING_API_KEY`): DHL bookings are refreshed at most every 2 hours
(when the booking page is opened and by an hourly job), within `DHL_TRACKING_DAILY` (default 200) of the 250 daily
calls. The booking page shows each step; a delivered shipment moves the booking to `delivered`.

Not yet: weight corrections after collection, own terms and privacy text for Kinan Ship (the form links to `/legal` and
`/privacy`).

## Go-live checklist (Admin → Kinan Ship → "Ready for customers?")

`src/ship/readiness.js` (`GET /api/admin/ship/readiness`, `POST /api/admin/ship/readiness/check`) lists each item as
done / to do / optional with the next step. It never returns a key or account number. "Run check now" runs the DHL and
EasyPost checks (sample prices only; nothing is booked or charged). `src/ship/dhlCheck.js` also runs once 25 s after
start-up when a DHL key is set (`DHL_SELFCHECK=0` turns it off) and logs lines starting `[dhl-check]`: DDP rates for
London → Riyadh / Berlin / New York (Kinan Ship) and Guangzhou → London (Kinan Shop, goods from China), and whether the
tracking key is accepted.

When DHL activates the keys, in this order (keys go in Render → Environment on both services, `kinan` and `kinan-fra`;
never in chat or in the code):

1. Tracking (developer portal app "KINAN SHIP", Shipment Tracking - Unified): `DHL_TRACKING_API_KEY`.
2. MyDHL API (from the DHL Express account manager): `DHL_API_KEY`, `DHL_API_SECRET`, `DHL_ACCOUNT`, and `DHL_TEST=1`
   while they are test keys. Press "Run check now": every route should show a DHL price. A route with an error means
   DHL has to allow that origin (import / third-country account) or the `DD` service on the account.
3. Test booking on the test keys: staff preview on, book and pay a demo shipment, then set `DHL_LABELS=1` and press
   "Book DHL: label + collection". Check the label, the customs invoice and the collection number in MyDHL.
4. Production: replace the test keys, remove `DHL_TEST`, check again.
5. Stripe live key and `STRIPE_WEBHOOK_SECRET`, email (`BREVO_API_KEY`, `MAIL_FROM`) — then the panel shows "Ready".
   Opening Kinan Ship to customers is a separate owner decision.

## Before launch (owner)

- Confirm with the Malta Communications Authority whether this model needs a postal authorisation; check the UK position too.
- Set the profit in Admin → Kinan Ship, and decide who pays when the carrier corrects the weight after collection.
- Trademark and domain check for the name Kinan Ship.

## MaltaPost

Owner decision (24 December 2026): MaltaPost is its own section (Admin → MaltaPost, and a card on `/warehouse`), no longer part of eBay,
and a Kinan Ship carrier. It is the exception to "door to door": its API cannot order a collection, so the sender hands the
parcel in and the offer says so (`dropoff: true`, `door_to_door: false`).

Worldwide (owner decision, 24 December 2026): from Malta the destination list is every country (`countries.postalCountries()`)
except the restricted ones and Libya; a country without a MaltaPost price shows no offer. Outside the EU the offer is DAP
(`dap: true`, `incoterm: "DAP"`): MaltaPost's API cannot bill duties to the sender, so the receiver may pay them on delivery.
The offer, booking page, email, payment page and invoice say so, the customer must accept it (`accept_duties`), and it never gets
the "Lowest price" mark next to a DDP offer. The booking also asks for the kind of sending, the country of origin and, if known,
the HS code; staff complete the HS code before the work order. USA: MaltaPost asked on 9 July 2026 not to use eSellers, so
`services/maltapost.js` refuses it (staff form too) until `NOT_BY_ESELLERS` is changed. The first price question after a pause can stay
unanswered: it is asked again after 5 seconds, and a quote from Malta waits up to 18 seconds instead of 8.

1. The customer books and pays Kinan. Names and addresses MaltaPost would refuse are corrected before payment.
2. Staff press "Create the MaltaPost work order" (`orderMaltaPost`): one per parcel, never twice; a lost answer needs a check.
3. Staff pay and print the label on the eSellers website, then save the tracking number and label PDF. The customer gets both.

A booking with a work order is refunded only after staff confirm it was removed on the eSellers website. The booking page has
copy buttons; names and addresses are shown only to the signed-in account that booked, not to anyone holding the link.

VERIFY: that `00000` is accepted for countries without postcodes, the format and currency (EUR assumed) of the rates answer, size limits, whose return address is on the label, and
MaltaPost's permission to post for third parties.

Storage in Malta: `MALTA_WAREHOUSE` (JSON) or Admin → Customer warehouses. `/warehouse` → Customer storage combines parcels of one
customer into a box (`KB…`) and records what was sent. Storage, and combining that staff do
on their own, are not charged. Services a customer asks for are paid first: see "Services on stored parcels".

## Kinan Ship and Kinan Warehouse (`src/services/storedShip.js`)

Sending a stored parcel: staff measure it (`/warehouse` → Customer storage → Measure); its customer picks it on `/ship`; origin, weight
and size come from the warehouse's record, and the warehouse is the sender. The booking reserves the parcel, so it cannot be boxed, sent by
hand or booked again. Staff see the booking without prices, print the label once the carrier is booked, and press "Handed to the
carrier", which records the booking's tracking number.

The customer-facing offer must show the exact shipping term and explanation for that selected service, even when the parcel originated
in KINAN Warehouse. The warehouse record supplies parcel facts; it does not determine the Incoterm. The same immutable term/payer/charge
snapshot must flow from quote to checkout, booking, tracking/booking details, email and invoice.

Sending to one of our warehouses: when a booking addressed there gets its tracking number, the parcel is listed as expected under the
Kinan ID written on the address, else the ID of the account that booked. The dock scan then files it.

Warehouses NSS activated but whose street address is not added are listed for staff as such and cannot be used. NSS shows
no street address in its API or in its receiving form before a receiving order exists (checked 25 December 2026).

## Services on stored parcels (`src/services/parcelCare.js`)

Closed until an admin sets a price and opens them (Admin → Kinan Ship → Services on stored parcels). A customer chooses parcels
under "My parcels in KINAN warehouses" on `/ship`, sees the total and pays on Stripe before any work starts.

- **Photo inspection** (one parcel): staff upload up to 6 photos (`/warehouse` → Customer services). The customer approves
  them, which frees the parcel, or reports a problem, which keeps it held until new photos, a refund or "Settled".
- **Combine into one box** (2 to 20 parcels of one warehouse): staff enter the box weight; the box is then measured as usual.
- **Repacking rule** (off by default): every stored parcel must be in KINAN packaging before it is booked or sent. Staff choose
  the size when measuring; a fixed box fills in its outer size. It covers stored parcels, not shop orders.

A held parcel cannot be booked, boxed, measured, moved or sent. The price comes from the settings and must equal the one the
customer saw. A wrong amount, or a payment after cancelling, is refunded automatically. Unpaid requests end after 24 hours, after
Stripe was asked once more. Photos are private and deleted 60 days after the service ends.

Not included: a PDF invoice for a service, the phone app's own screens, and shop orders.
