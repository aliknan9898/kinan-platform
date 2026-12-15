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

## Logo and colour

Approved by the owner on 15 December 2026: the original KINAN bag logo with the green changed to navy `#10264D`; white and gold
stay the same. Files in `public/assets/`: `logo-ship.png`, `icon-ship-192/512.png`, `icon-ship-maskable-512.png`,
`apple-touch-icon-ship.png`, `favicon-ship-48.png`. The page's buttons use the same navy (`ship.css`).

## Downloads

Each app has its own page: `/download` (Kinan Shop, linked from the homepage), `/download/seller` (linked from the seller page) and
`/download/ship` (linked from the Kinan Ship page). Customers are sent from `/download/ship` to the opening-soon page until it opens.

## Adding a provider

Create `src/ship/<name>Provider.js` exporting `{ id, services(), quote(shipment, { signal }) }`, return the rows described at the top of
`quotes.js`, and add it to `providers()`. Each provider has 8 seconds; one that fails is left out and the rest are shown.

## Stage 2: Eurosender sandbox

- Needs a sandbox API key from the owner, set as an environment variable (never in the repository or a chat).
- API reference: https://integrators.eurosender.com/apis (sandbox host `sandbox-api.eurosender.com`).
- VERIFY: whether a quote names the courier for each option, or only the service type. The page shows a carrier name.
- VERIFY: written permission to resell to Kinan Ship's customers.

## Stage 3: booking

Payment, label, tracking, sender and receiver details, customs data, prohibited goods, refunds, terms and privacy text.
Touches money and personal data, so it needs the owner's approval before any production step.

## Before launch (owner)

- Confirm with the Malta Communications Authority whether this model needs a postal authorisation; check the UK position too.
- Set the profit in Admin → Kinan Ship, and decide who pays when the carrier corrects the weight after collection.
- Trademark and domain check for the name Kinan Ship.
