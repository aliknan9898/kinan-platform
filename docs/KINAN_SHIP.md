# Kinan Ship

Public shipping broker: enter one shipment, compare price and speed between carriers, then book. It works for Kinan orders
and for anyone else (for example a customer in the UK sending a parcel to Malta). The China warehouse app (`/warehouse`)
stays as it is, as the internal staff screen.

## Stage 1 (this branch)

| Part | File |
|---|---|
| Comparison engine: validation, charged weight, margin, customs notice, sorting | `src/ship/quotes.js` |
| Example carriers and prices (no network) | `src/ship/demoProvider.js` |
| Page, styles, script, Arabic | `public/ship.html`, `public/assets/ship.css`, `ship.js`, `i18n-ship.js` |
| Tests | `test/ship.test.js` |

Nothing is booked or paid. City and postcode are validated as text without truncation and used for the comparison only.

**Who can open it:** customers get 404 on `/ship` and `/api/ship/*`. An admin can switch on the staff preview in Admin → Kinan
Ship; signed-in admin, procurement, finance, support and warehouse accounts can then open `/ship`. There is no switch that opens
it to customers while only example carriers exist. The same access rules apply locally.

**Admin → Kinan Ship** (`public/assets/admin-ship.js`, `src/ship/settings.js`, admins only, changes are in the audit trail):
staff preview, profit, carrier services on/off, and a price check that shows cost, profit and customer price.
A stale settings form must be reloaded before saving. This check is local to one server process, not a distributed lock.

**Prices** are whole EUR cents. Profit is the higher of a percentage and a minimum per shipment, both 0 until an admin sets them.
Cost and profit are returned only to admins. Charged weight is the higher of real weight and volume (cm3 / 5000) for each parcel,
in half-kilo steps.

**Customs notice** appears for every route except inside one country or between EU countries. It does not handle special
territories (for example Northern Ireland, the Canary Islands or Livigno); the live provider must decide those.

The sender form collects contents, category and declared EUR value. The restrictions notice is a draft for legal review. Demo prices ignore goods.

Anonymous preview snapshots expire after 15 minutes or process restart. Only the random ID, service ID, final cents, currency, collection mode, delivery range and timestamps are retained in memory. Before booking, verify shipment binding and provider validity and use shared durable storage.

Filters use collection mode and the upper working-day estimate. Badges refer to the original comparison.

Each browser can save or delete up to ten sets of dimensions in localStorage. No weight, name, address or contents are saved.

Sandbox mode replaces demo providers. Only use synthetic data in an isolated development environment.

Sandbox estimates are displayed as days without claiming a working-day calendar.

Sandbox service codes remain stable across language changes.

## Adding a provider

Create `src/ship/<name>Provider.js` exporting `{ id, services(), quote(shipment, { signal }) }`, return the rows described at the top of
`quotes.js`, and add it to `providers()`. Invalid rows and unsafe totals are excluded. A nonempty response with no valid rows counts as a failure. Each provider has 8 seconds; one that fails is left out and the rest are shown.

## Stage 2: Eurosender sandbox

- Disabled by default. Requires KINAN_SHIP_SANDBOX=1 and EUROSENDER_SANDBOX_KEY outside production. Only POST /v1/quotes is supported. Redirects are rejected. No order or payment is created.
- Declared contents, EUR amount, route (cities and optional postcodes), weight and dimensions leave the server when enabled. Use synthetic data only. One package, whole EUR and whole centimetres. No implicit rounding.
- Only unambiguous supported door_to_door or shop_to_door services with original EUR gross prices and numeric delivery estimates are displayed. Prices exclude optional services and pickup date fees. VERIFY edt formats, calendar semantics, VAT treatment, credit eligibility and provider validity before broader use.
- API reference: https://integrators.eurosender.com/apis (sandbox host `sandbox-api.eurosender.com`).
- ServiceTypeResponse documents name (service type), serviceSubtype and courierId, with no courier name. Display the generic sandbox label and service codes.
- VERIFY: written permission to resell to Kinan Ship's customers.

## Stage 3: booking

Payment, label, tracking, sender and receiver details, customs data, prohibited goods, refunds, terms and privacy text.
Touches money and personal data, so it needs the owner's approval before any production step.

## Before launch (owner)

- Confirm with the Malta Communications Authority whether this model needs a postal authorisation; check the UK position too.
- Set the profit in Admin → Kinan Ship, and decide who pays when the carrier corrects the weight after collection.
- Trademark and domain check for the name Kinan Ship.
