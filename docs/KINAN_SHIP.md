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

**Switch:** `KINAN_SHIP_MODE=demo` turns the preview on. With any other value `/ship` and `/api/ship/*` answer 404, so merging
the branch does not publish example prices. Run it locally:

```bash
KINAN_SHIP_MODE=demo DATA_DIR=/tmp/kinan-ship npm start   # then open http://localhost:<PORT>/ship
```

**Prices** are whole EUR cents. `KINAN_SHIP_MARGIN_PCT` is added to the carrier's cost; the cost and the margin are never
returned by the API. Charged weight is the higher of real weight and volume (cm3 / 5000) for each parcel, in half-kilo steps.

**Customs notice** appears for every route except inside one country or between EU countries. It does not handle special
territories (for example Northern Ireland, the Canary Islands or Livigno); the live provider must decide those.

## Adding a provider

Create `src/ship/<name>Provider.js` exporting `{ id, quote(shipment, { signal }) }`, return the rows described at the top of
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
- Decide the margin and who pays when the carrier corrects the weight after collection.
- Trademark and domain check for the name Kinan Ship.
