# KINAN Ship — Multi-Carrier Integration Plan

**Status:** Approved implementation plan; documentation-only foundation PR  
**Target:** KINAN Ship in `aliknan9898/kinan-platform`  
**Baseline:** Current `main` at branch creation  
**Safety:** No production configuration, credentials, customer data, live bookings, payment flows, or deployments are changed by this plan.

## 1. Objective

Extend the existing KINAN Ship broker into a carrier-neutral logistics platform. KINAN Ship remains the single orchestration layer used by the customer, seller, warehouse and admin applications. Carrier-specific API details stay in backend adapters; the apps must not call carrier APIs directly.

The platform must distinguish these capabilities for every carrier:

- Service discovery and coverage
- Live rate quotation
- Shipment booking / label purchase
- Label and customs-document retrieval
- Pickup scheduling
- Tracking polling and webhook events
- Cancellation and voiding
- Returns and claims

A carrier must never be shown as fully integrated merely because its name appears in a tracking catalogue or admin list.

## 2. Existing implementation found in main

The current KINAN Ship implementation already has a quote engine and a provider interface. The existing quote-provider contract in `src/ship/quotes.js` is:

```js
{
  id,
  quote(shipment, { signal }) // => normalized offer rows
}
```

Normalized offer rows currently include:

```js
{
  code, carrier, service, cost_minor, currency,
  days_min, days_max, pickup, tracked
}
```

The current provider loader in `src/ship/quotes.js` includes:

| Provider | Current role found in code/docs | Important limitation to preserve |
|---|---|---|
| EasyPost | Multi-carrier live quotes; optional automated label booking | Real account/carrier coverage and DDP eligibility require account-level verification |
| DHL Express | Live rates, DHL booking/label flow, DHL tracking | Third-country origin permissions and Duties & Taxes Paid (DD) must be verified |
| Aramex | Live rates | DDP depends on account configuration; do not infer booking capability from quotes |
| Eurosender | Quote integration | Booking is currently manual; customs routes are not represented as DDP |
| Easyship | Quote integration | Booking is currently manual; validate address fields, duties and account permissions |
| MaltaPost | Malta-origin rates and manual fulfilment path | Drop-off / DAP exception exists; preserve current owner-approved behavior |
| NextSmartShip (NSS) | Admin price-check only, using a checked static rate table | Not a live rate API or bookable carrier integration; current table is limited and must not be presented as a live quote |

Warehouse fulfilment integrations such as SFC and NextSmartShip warehouse hand-off are related to fulfilment, but are not automatically equivalent to a public KINAN Ship carrier rate-and-booking adapter. Keep those responsibilities separate and connect them through an explicit hand-off contract.

## 3. Core design

### 3.1 Carrier capability registry

Create a backend-owned registry describing each carrier and each independently verified capability. Suggested fields:

- Stable internal carrier ID and display name
- Integration status: `planned`, `in_development`, `sandbox_verified`, `production_verified`, `disabled`
- Capabilities: `services`, `quote`, `book`, `label`, `pickup`, `tracking_poll`, `tracking_webhook`, `cancel`, `returns`, `claims`
- Supported origin/destination countries and service restrictions
- Supported Incoterms / DDP evidence
- Credential names only (never credential values)
- Last successful sandbox/production verification timestamp
- Last health-check result and sanitized error category

Capability status is independent. For example, a carrier may be `production_verified` for quotes but `planned` for booking and tracking.

### 3.2 Provider adapter contract

Keep the existing quote contract backward-compatible while adding optional methods in later, separately tested changes:

- `services({ signal })`
- `quote(shipment, { signal })`
- `book(booking, { signal, idempotencyKey })`
- `getLabel(shipmentRef, { signal })`
- `schedulePickup(shipmentRef, pickup, { signal })`
- `track(trackingRef, { signal })`
- `cancel(shipmentRef, { signal, idempotencyKey })`
- `verifyWebhook(request)` and `parseWebhook(request)`

No provider may implement a fake success response for an unsupported operation. Unsupported capabilities must be explicit and safely refused.

### 3.3 Normalized shipment lifecycle

Map carrier-specific statuses into a KINAN-owned vocabulary, retaining the raw carrier event for audit:

- `created`
- `label_created`
- `pickup_scheduled`
- `collected`
- `in_transit`
- `customs_clearance`
- `exception`
- `out_for_delivery`
- `delivered`
- `return_in_transit`
- `returned`
- `cancelled`

Events must be deduplicated and processed idempotently. Webhook authenticity must be verified before an event is accepted. Polling is a fallback, not a reason to expose duplicate or regressive status updates.

### 3.4 Rate and routing rules

The existing quote engine remains the source of customer-facing offer normalization, sorting and filtering. Future routing must compare only valid offers and must not assume that the cheapest quote is operationally best.

Routing inputs should include:

- Total landed shipping cost and currency
- Delivery estimate and service level
- Pickup / door-to-door availability
- DDP capability and customs responsibility
- Origin, destination and postcode coverage
- Actual and volumetric weight rules
- Parcel dimensions, goods category and restricted-item rules
- Tracking quality and historical delivery performance
- Insurance, surcharge and remote-area costs

All amounts remain integer minor units with an ISO currency. Currency conversion and rounding must be explicit. A quote must not be booked at a materially changed price without the existing price-change guard and staff approval.

## 4. DDP, customs and customer protection

Owner clarification (26 December 2026): shipping type is selected and displayed per exact service/quote offer, not per carrier company. A carrier may offer DDP on one service and DAP on another, or may not offer DDP at all. The previous blanket assumption that every KINAN Ship offer is DDP is superseded.

- Preserve the exact Incoterm or shipping type returned and verified for each offer (for example DDP, DAP or EXW). If the provider cannot establish the term and payer, show `Shipping terms unconfirmed`; never infer DDP from a carrier brand, service name, destination, tax estimate or generic capability flag.
- DDP is shown only when the exact carrier account + service + origin/destination route confirms duties/taxes are prepaid or billed to KINAN under an eligible arrangement. Record the evidence and responsible payer.
- DAP must explain that import duty/tax and receiver-side clearance/handling not included in the offer may be collected from the recipient before delivery.
- EXW must explain the exact limited scope and the remaining collection, export, carriage and import steps the customer must arrange/pay. Do not market EXW as door-to-door.
- Door-to-door and Incoterm are separate attributes. A service can be door-to-door DAP; drop-off services must state where the sender hands over the parcel.
- Show a compact type badge plus plain-language customer instructions beside each quote and repeat the same explanation before payment. Carry the immutable term, payer, included/excluded charge components, evidence/source and route snapshot through quote, checkout, booking, email, invoice and admin.
- For any other term, explain the verified scope and payer. If that cannot be established, block checkout until clarified.
- Preserve MaltaPost's documented drop-off and DAP behavior.

Do not advertise DDP for a destination until tax registration, customs process, brokerage charges, product restrictions and carrier account permissions have been verified. Estimates are not proof of a DDP service.

## 5. Carrier rollout sequence

The following is a rollout order, not a claim that accounts or API access are already approved.

### Wave 0 — Stabilize and inventory existing providers

- Add a machine-readable capability registry for current KINAN Ship providers.
- Verify each provider's configured state without displaying secret values.
- Separate quote, booking, label, pickup and tracking readiness.
- Preserve EasyPost and DHL booking safety controls.
- Identify any duplicated carrier functionality between KINAN Ship and warehouse fulfilment.

### Wave 1 — China-origin carrier adapters

1. 4PX
2. YunExpress

For each carrier, first obtain official API documentation and a commercial account with the necessary permissions. Confirm authentication, sandbox availability, rate endpoints, booking endpoints, label formats, pickup rules, tracking endpoints/webhooks, DDP service codes, surcharge rules and origin restrictions before implementing the adapter.

### Wave 2 — Additional China cross-border carriers

3. CNE
4. SF International
5. Cainiao
6. Yanwen
7. UBI Smart Parcel

Implement only against the exact API product and permissions approved for KINAN. A tracking-only API, marketplace API or aggregator feed must not be described as a booking integration.

### Wave 3 — Express and destination delivery

- UPS
- FedEx
- Aramex (complete booking/tracking capabilities where available)
- Local last-mile carriers by destination country

Use direct carrier APIs where commercially available and an aggregator only where it provides an approved, supportable account and clear DDP responsibility.

### Tracking aggregation

Evaluate 17TRACK as a tracking-data provider. Keep it separate from the carrier booking adapters: it may normalize tracking events, but it does not by itself prove that KINAN can rate, book, buy labels, arrange pickup or pay duties with a carrier. Confirm API plan, registration requirements, webhook signature model, event latency, coverage and permitted commercial use before enabling it.

## 6. Required Admin experience

Admin → KINAN Ship should eventually show:

- Carrier directory and account owner
- Separate status for every capability
- Missing credential names (never values)
- Sandbox / production mode
- Last connection test and last successful operation
- Country and service coverage
- DDP evidence and limitations
- Rate comparison and surcharge breakdown
- Shipment, label, pickup and tracking operations
- Webhook delivery health, retries and dead-letter events
- Cancellation, claims and carrier invoice reconciliation
- Audit log for every manual or automated action

A green connection indicator means only that the tested operation succeeded; it must not imply all carrier capabilities are available.

## 7. Data and security requirements

Before persistence changes, inspect the existing database collections and migration conventions. Do not introduce a second shipment source of truth.

The eventual data model must support carrier accounts, service capabilities, quotes, shipments, parcels, labels/documents, tracking events, webhook deliveries, claims and invoice reconciliation. Store credential references only; secrets stay in the approved backend secret store.

Required controls:

- Idempotency for booking, label purchase, cancellation and webhook processing
- Webhook signature verification and replay protection
- Per-carrier timeouts, bounded retries and circuit breaking
- Sanitized logs; no credentials, full addresses or customs payloads in logs
- Audit trail for price changes, overrides and manual status changes
- Role-based access to costs, credentials and customer shipment data
- No live purchases or payments in tests

## 8. Acceptance criteria for each carrier PR

A carrier is not production-ready until all applicable checks pass:

1. Official API documentation and account permissions are recorded.
2. Missing credentials fail closed with a safe, actionable status.
3. Authentication is tested with sandbox credentials.
4. Supported services and coverage are discovered or explicitly documented.
5. Quotes normalize correctly and reject unsupported routes.
6. DDP eligibility is evidenced per service and route.
7. Booking is idempotent and tested in sandbox.
8. Labels and pickup references are stored securely.
9. Tracking events normalize, deduplicate and reject invalid webhook signatures.
10. Cancellation and returns are tested where supported.
11. Provider timeouts, malformed responses, rate limits and outages are covered by tests.
12. Tests use mocks or sandbox accounts only; no production shipment is purchased.
13. Admin capability status reflects the verified operations accurately.

## 9. Immediate implementation sequence

1. This plan: document the target architecture and carrier acceptance contract.
2. Add the capability registry and tests for existing providers without changing customer-visible behavior.
3. Add a read-only Admin capability/health view.
4. Implement 4PX quote adapter after official docs and sandbox/account details are available.
5. Implement 4PX booking, label and tracking as separately gated capabilities.
6. Repeat for YunExpress, then the remaining carrier waves.
7. Add routing automation only after the relevant carrier capabilities are production-verified.

## 10. Explicit non-goals of this plan PR

- No carrier credentials or secrets are added.
- No production environment variables are changed.
- No live carrier API calls, bookings, labels, pickups or payments are made.
- No customer-facing shipping behavior or DDP policy is changed.
- No database schema or production data is changed.
- No Render deployment or service restart is triggered.
- No merge to `main` is performed.
