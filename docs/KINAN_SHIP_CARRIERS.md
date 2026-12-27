# KINAN Ship: carriers and capabilities

What the CODE can do once a provider's settings are present and its switches are on. This is not proof that an account works:
the live status is in Admin → Kinan Ship → Shipping providers, and `operational` there needs a price and a booking that worked.
Source: `src/ship/carrierRegistry.js` (a test checks that every provider is in this file).

- **yes**: the code calls the provider · **by hand**: staff do it on the provider's site and record it in Admin
- **other module**: done elsewhere in KINAN, not in Kinan Ship · **no**: not available
- No provider here has been called with a real account from this branch. Tests use invented answers.

## Capability matrix

| Provider | Live prices | Booking | Labels | Customs documents | Collection | Tracking | Automatic updates | Cancel after booking |
|---|---|---|---|---|---|---|---|---|
| DHL Express | yes | yes | yes | yes | yes | yes | yes | by hand |
| Aramex | yes | by hand | by hand | no | no | yes | yes | by hand |
| UPS | yes | by hand | by hand | no | no | yes | yes | by hand |
| SF International | no | no | no | no | no | yes | yes | no |
| Cainiao | no | no | no | no | no | yes | yes | no |
| YunExpress | no | no | no | no | no | yes | yes | no |
| 4PX | no | other module | no | no | no | yes | yes | no |
| China Post / EMS | no | no | no | no | no | yes | yes | no |
| ChinaDivision | no | other module | no | no | no | other module | other module | other module |
| EasyPost | yes | yes | yes | no | no | yes | yes | by hand |
| Easyship | yes | by hand | by hand | no | no | yes | yes | by hand |
| Eurosender | yes | by hand | by hand | no | no | yes | yes | by hand |
| Sendcloud | yes | yes | yes | yes | no | yes | yes | by hand |
| NextSmartShip | no (reference table) | other module | other module | no | no | yes | other module | no |
| MaltaPost | yes | yes | by hand | no | no | yes | yes | by hand |
| CJ Dropshipping | other module | other module | no | no | no | other module | other module | other module |
| SFC (SendFromChina) | other module | other module | no | no | no | yes | yes | no |
| 17TRACK | no | no | no | no | no | yes | yes | no |

Tracking and automatic updates come from 17TRACK for every carrier except ChinaDivision, which is read directly (`src/services/chinadivision.js`); DHL (`DHL_TRACKING_API_KEY`) and UPS are also read directly.
17TRACK only tracks. It is never a source of prices, bookings or shipping terms.

## Requirements and gaps

| Provider | API documentation | Needed | DDP proof | Not built or not proven |
|---|---|---|---|---|
| DHL Express | public | `DHL_API_KEY`, `DHL_API_SECRET`, `DHL_ACCOUNT` | DD priced in the DHL answer for that product and route | Cancel a booked shipment; Direct DHL webhooks |
| Aramex | after an account is opened | `ARAMEX_USERNAME`, `ARAMEX_PASSWORD`, `ARAMEX_ACCOUNT`, `ARAMEX_PIN` | ARAMEX_DDP=1 and the route in ARAMEX_DDP_ROUTES | Booking and labels in Kinan Ship (shop orders have them in the warehouse screen); Transit time from the carrier |
| UPS | public | `UPS_CLIENT_ID`, `UPS_CLIENT_SECRET`, `UPS_ACCOUNT` | Only UPS service 072 (Worldwide Economy DDP); other rates do not state who pays | Booking and labels; First test with a real UPS account |
| SF International | after an account is opened | SF account and API access | — | Rates, booking and labels |
| Cainiao | after an account is opened | Cainiao partner contract and API access | — | Rates, booking and labels |
| YunExpress | after an account is opened | YunExpress customer code and API secret | — | Rates, booking and labels |
| 4PX | after an account is opened | `FOURPX_APP_KEY`, `FOURPX_APP_SECRET` | — | Rates and labels; Consolidation code is unverified and runs as a simulation (CARRIER_MOCK_MODE) |
| China Post / EMS | after an account is opened | China Post contract through a branch or agent | — | Rates, booking and labels |
| ChinaDivision | after an account is opened | `CHINADIVISION_APP_ID`, `CHINADIVISION_APP_SECRET` | Not stated by their API | Shipping prices, stock levels and choice of shipping method are not in their API; First test with the real account |
| EasyPost | public | `EASYPOST_API_KEY` | An Incoterm on the individual rate; the documented rate has none | Label refund; Collection |
| Easyship | public | `EASYSHIP_API_TOKEN` | incoterms on the individual rate | Booking and labels |
| Eurosender | public | `EUROSENDER_API_KEY` | None: the quote has no Incoterm | Booking and labels |
| Sendcloud | public | `SENDCLOUD_PUBLIC_KEY`, `SENDCLOUD_SECRET_KEY` (`SENDCLOUD_LABELS=1` for labels) | None: DAP or DDU on the individual option; DDP needs a direct carrier contract | Collection; Cancel a label; Labels to countries that need a state or province; Written permission to ship for Kinan Ship customers; Whether VAT is added on the invoice; First real label |
| NextSmartShip | after an account is opened | `NSS_CLIENT_ID`, `NSS_CLIENT_SECRET` | None: prices were read by hand | Live rates before an order exists; Booking from Kinan Ship |
| MaltaPost | after an account is opened | `MALTAPOST_API_KEY` | Never outside the EU: always DAP | Label and payment by API; Transit time from the carrier |
| CJ Dropshipping | public | `CJ_API_KEY` | Not stated by CJ | CJ prices shipping only for its own products, so it is used by the shop and not by Kinan Ship quotes |
| SFC (SendFromChina) | after an account is opened | `SFC_RATES_ENABLED` | Not stated by the rate | Kinan Ship quotes and booking |
| 17TRACK | public | `TRACK17_API_KEY` | Tracking only: never evidence of prices or terms | — |

## How the parts fit

| Part | File |
|---|---|
| One entry point for server code | `src/ship/index.js` |
| Providers, capabilities, status | `src/ship/carrierRegistry.js` |
| Prices from every provider in one format | `src/ship/quotes.js` + `src/ship/*Provider.js` |
| Best value, staff recommendation, reports | `src/ship/compareOffers.js` |
| DDP / DAP / EXW per offer | `src/ship/terms.js` |
| Booking, payment, labels, cancelling | `src/ship/bookings.js` |
| One timeline for every carrier | `src/ship/tracking.js` |
| Errors, one retry for prices, pauses | `src/ship/health.js` |

## API

| Route | Who |
|---|---|
| `GET /api/ship/carriers`, `POST /api/ship/quotes`, `POST /api/ship/bookings` | Whoever may open Kinan Ship (owner; staff in preview) |
| `GET /api/ship/bookings/:ref`, `/tracking`, `/label`, `/invoice`; `POST …/cancel` | The booking's own link token |
| `GET /api/admin/ship/control`, `POST /api/admin/ship/providers/:id/test`, `POST /api/admin/ship` | Admin |
| `POST /webhooks/17track` | 17TRACK, signed: SHA-256 of `<body>/<TRACK17_API_KEY>` in `sign` |

`POST /api/ship/quotes` with `shows_terms: true` returns every offer. Without it (apps from before shipping terms) only confirmed
DDP door-to-door offers are returned, because those apps say that about every offer.

Cancelling by the customer: unpaid bookings end at once; for paid ones staff get a request and decide. Nothing refunds by itself.

## Rules

- **Best value** (shown to customers): 60% price, 40% delivery time, among offers that can be booked. For DAP and EXW the
  estimated duties are added for the comparison only.
- **Recommendation** (staff only) also uses the wish, a deadline, wanted terms, route priorities from Admin and the on-time record.
- **On-time record**: real delivered bookings only, from 10 deliveries on; before that nothing is shown.
- **Outage**: a price question is tried twice; after 4 outages in a row (2 for refused keys) the provider is paused for 2 (10) minutes.
- Insurance is not offered by any connected provider, so offers say `insurance: not_offered`.

## Not connected yet

The shop's own shipments (warehouse screen, `services/couriers.js`), CJ, SFC and NextSmartShip fulfilment, and the Libya route
(`services/libya.js`) keep their own flows. Kinan Ship does not deliver to Libya. Sellers have no Kinan Ship access.

## Sendcloud: first connection

1. Sendcloud panel → Integrations → Sendcloud API: name `KINAN Ship`, read-only access if it allows prices. Put both keys in Render only; leave `SENDCLOUD_LABELS` empty.
2. Admin → Kinan Ship → Sendcloud → test: one price from London to Berlin. Nothing is booked.
3. It is asked only for parcels sent from Austria, Belgium, France, Germany, Italy, the Netherlands, Spain or the UK. Shop orders leave from China, so it never prices them.
4. FedEx has no delivery time in Sendcloud's answer, so its usual 2–6 days are shown as an estimate. Other options with no delivery time, no price, a pick-up point or a letter format are left out. Options without a stated Incoterm across a customs border, and all DDP options, stay unconfirmed and cannot be booked.
5. Before `SENDCLOUD_LABELS=1`: Sendcloud's written answer that the account may ship parcels of Kinan Ship customers, keys with write access, and a check of one invoice for VAT. A label is invoiced when it is created, used or not.
6. `external_reference_id` is the Kinan Ship booking number: a repeated request returns the same shipment. After an unclear answer staff check the Sendcloud panel before cancelling.

## Aramex: first connection

1. Test service only: `ARAMEX_USERNAME`, `ARAMEX_PASSWORD`, `ARAMEX_ACCOUNT`, `ARAMEX_PIN`, `ARAMEX_ENTITY`, `ARAMEX_COUNTRY`, and `ARAMEX_API_URL` when Aramex gives a separate test address.
2. Admin → Kinan Ship → Aramex → test: one price from London to Dubai. Nothing is booked. A refusal shows Aramex's own reason and which of the two last settings is empty.
3. Leave `ARAMEX_DDP` and `ARAMEX_DDP_ROUTES` empty until Aramex confirms in writing which routes it bills duties to Kinan on. Until then the offers are unconfirmed and cannot be booked.

## DHL Express: first connection

1. Test service only: `DHL_API_KEY`, `DHL_API_SECRET`, `DHL_ACCOUNT`, `DHL_TEST=1`; leave `DHL_LABELS` empty (no bookings).
2. Admin → Kinan Ship → check: sample prices from the UK and China. Nothing is booked.
3. An offer is DDP only when DHL prices service `DD` into it. Where DHL refuses `DD` for a route, prices are asked once more without it and stay unconfirmed.
4. Shipments inside the EU are sent as not customs declarable. The collection day is never a Saturday or Sunday; public holidays are not known.
5. Ask DHL to confirm for the account: `DD` enabled, third-country shipping (collection outside the account's country), and production access.
6. Two accounts: `DHL_ACCOUNT` is used for collections in `DHL_ACCOUNT_COUNTRY` (default GB) and `DHL_IMPORT_ACCOUNT` everywhere else, including the shop's warehouse in China. Without `DHL_IMPORT_ACCOUNT` every shipment uses `DHL_ACCOUNT`, as before. With it, the check also prices a third-country route (China to Saudi Arabia). Whether DHL accepts the import number as `shipper` is unconfirmed until the first real answer.
