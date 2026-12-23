// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* The OpenAPI 3.0 document, generated from the route table and the schemas below. */
'use strict';
const { config } = require('../config');
const { SCOPES } = require('./services/keys'); const { EVENTS } = require('./services/configs');
const s = (example, extra) => ({ type: 'string', ...(example !== undefined ? { example } : {}), ...extra }); const n = (example) => ({ type: 'integer', ...(example !== undefined ? { example } : {}) });
const nil = (x) => ({ ...x, nullable: true }); const at = { type: 'string', format: 'date-time' }; const ref = (x) => ({ $ref: `#/components/schemas/${x}` }); const arr = (items) => ({ type: 'array', items }); const free = { type: 'object', additionalProperties: true }; const bool = { type: 'boolean' };
/** Every listed property is always present in an answer, except those named in `optional`. */
const o = (properties, optional = []) => ({ type: 'object', properties, required: Object.keys(properties).filter((k) => !optional.includes(k)) });
const page = (x) => o({ data: arr(ref(x)), next_cursor: nil(s()) }); const listOf = (x) => o({ data: arr(ref(x)) });
const SIZE = nil(o({ length: n(300), width: n(220), height: n(120) })); const EUR = s('EUR');
const SCHEMAS = {
  Problem: o({ type: s('/api/docs#errors-invalid_input'), title: s('Invalid request body'), status: n(400), code: s('INVALID_INPUT'), request_id: s('req_…'), detail: s(), errors: arr(o({ field: s('items[0].quantity'), code: s('too_small'), detail: s('At least 1') }, ['detail'])) }, ['detail', 'errors']),
  Job: o({ job_id: s(), type: s('products.import'), state: s('queued', { enum: ['queued', 'running', 'done', 'failed'] }), total: n(1), succeeded: n(0), failed: n(0), results: arr(free), error: s(), created_at: at, finished_at: nil(at) }, ['error']),
  Product: o({ product_id: s(), source: s('cj'), source_id: s(), source_url: nil(s()), external_id: nil(s()), status: s('active'), version: n(1), title: s('Wireless Desk Lamp'), description: s(), translations: free, keywords: arr(s()), images: arr(s()), category: nil(s()), weight_grams: nil(n(620)), ai_state: s('none', { enum: ['none', 'queued', 'done', 'failed'] }), currency: EUR,
    variants: arr(o({ variant_id: s(), sku: s(), options: free, image: nil(s()), stock: n(42), weight_grams: nil(n(620)), price_minor: n(1250) })), synced_at: nil(at), created_at: nil(at), updated_at: nil(at) }),
  ProductPage: page('Product'),
  Address: o({ recipient: s(), line1: s(), line2: nil(s()), city: s(), region: nil(s()), postal_code: nil(s()), country: s('CN'), phone: nil(s()) }),
  Warehouse: o({ warehouse_id: s(), code: s('CN-SZ'), name: s(), country: s('CN'), services: arr(s('qc')), address: ref('Address'), suite_code: s('KNAB12CD') }), WarehouseList: listOf('Warehouse'),
  ServiceRequest: o({ request_id: s(), parcel_id: s(), type: s('qc'), state: s('requested', { enum: ['requested', 'done', 'rejected'] }), instructions: nil(s()), result: free, fee_minor: n(100), created_at: at, finished_at: nil(at) }), ServiceRequestList: listOf('ServiceRequest'),
  Parcel: o({ parcel_id: s(), warehouse_id: s(), tracking_number: s(), carrier: nil(s()), reference: nil(s()), state: s('stored'), version: n(1), items: arr(free), declared_value_minor: n(12500), currency: EUR, weight_grams: nil(n(850)), dimensions_mm: SIZE, problem: nil(s()), order_id: nil(s()), consolidation_id: nil(s()), arrived_at: nil(at), created_at: at, updated_at: at, photos: arr(o({ kind: s('qc'), url: s(), note: nil(s()), created_at: at })), services: arr(ref('ServiceRequest')), ship_to: ref('Address') }, ['ship_to']),
  ParcelPage: page('Parcel'),
  Consolidation: o({ consolidation_id: s(), warehouse_id: s(), state: s('ready', { enum: ['requested', 'ready', 'allocated', 'shipped', 'cancelled'] }), parcel_ids: arr(s()), options: free, weight_grams: nil(n()), dimensions_mm: SIZE, fee_minor: n(300), currency: EUR, order_id: nil(s()), version: n(1), created_at: at, updated_at: at }),
  ShippingOption: o({ option_id: s('sandbox:ground:ddp'), incoterm: s('DDP', { enum: ['DDP', 'DDU'] }), carrier: s(), service: s(), days_min: n(7), days_max: n(10), tracked: bool, shipping_minor: n(2100), duties_minor: n(300), taxes_minor: n(650), customs_fees_minor: n(350), total_minor: n(3400), receiver_pays_minor: n(0), estimate: s('verified', { description: 'How reliable the duty and tax figures are: none, estimated, verified or override' }), display_total: nil(o({ currency: s('USD'), amount: { type: 'number' }, approximate: bool })) }, ['display_total']),
  ShippingQuote: o({ shipping_quote_id: s(), currency: EUR, expires_at: at, origin: free, destination: free, chargeable_weight_kg: { type: 'number' }, basis: free, options: arr(ref('ShippingOption')) }),
  Totals: o({ items_ex_tax_minor: n(1250), shipping_ex_tax_minor: n(2100), duties_minor: n(300), handling_minor: n(350), tax_minor: n(650), payable_minor: n(4650) }),
  Order: o({ order_id: s(), external_order_ref: s('SHOP-1001'), source: s('direct', { enum: ['direct', 'warehouse'] }), version: n(1), status: o({ payment: s('settled'), fulfillment: s('confirmed') }), payment_method: s('wallet'), currency: EUR, items: arr(free), parcel_ids: arr(s()), totals: ref('Totals'), shipping: free, shipment: nil(o({ shipment_id: s(), state: s(), tracking_number: s() })), cancellation: nil(o({ state: s(), reason_code: s() })), ship_to: free, created_at: at, updated_at: at }), OrderPage: page('Order'),
  Shipment: o({ shipment_id: s(), order_id: s(), state: s('label_created'), version: n(1), carrier: s(), service: s(), incoterm: s('DDP'), tracking_number: s(), tracking_url: nil(s()), label_url: s(), parcels: arr(free), events: arr(free), shipped_at: nil(at), delivered_at: nil(at), created_at: at, updated_at: at }),
  Tracking: o({ tracking_number: s(), kind: s('outbound', { enum: ['outbound', 'inbound', 'external'] }), state: s('in_transit'), carrier: nil(s()), tracking_url: nil(s()), order_id: s(), shipment_id: s(), parcel_id: s(), events: arr(free), delivered_at: nil(at) }, ['order_id', 'shipment_id', 'parcel_id']),
  Reel: o({ reel_id: s(), source: s('mine'), product_id: s(), title: s(), template: nil(s('showcase')), locale: s('en'), scenes: arr(free), duration_ms: n(7800), player_url: s(), embed_html: nil(s()), created_at: nil(at) }), ReelPage: page('Reel'),
  WalletBalance: o({ currency: EUR, balance_minor: n(50000), updated_at: nil(at) }),
  WalletTransaction: o({ transaction_id: s(), type: s('topup'), amount_minor: n(50000), balance_after_minor: n(50000), currency: EUR, reference: s(), description: s(), created_at: at }), WalletTransactionPage: page('WalletTransaction'),
  Webhook: o({ webhook_id: s(), url: s(), events: arr(s('order.updated', { enum: EVENTS })), state: s('active', { enum: ['pending_verification', 'active', 'disabled'] }), consecutive_failures: n(0), disabled_reason: nil(s()), verified_at: nil(at), created_at: at, signing_secret: s('whsec_…'), note: s() }, ['signing_secret', 'note']), WebhookList: listOf('Webhook'),
  Delivery: o({ delivery_id: s(), event_id: s(), type: s('order.updated'), state: s('delivered'), attempts: n(1), last_status: nil(n(200)), last_error: nil(s()), next_attempt_at: nil(at), delivered_at: nil(at), created_at: at }, ['created_at']), DeliveryList: listOf('Delivery'),
  Replay: o({ replayed: bool, delivery_id: s(), event_id: s() })
};
const INTRO = `Import products, use KINAN warehouses, get worldwide shipping prices, place orders and receive events.

**Money** is in whole EUR cents (\`_minor\`). **Lists** are newest first; pass \`next_cursor\` as \`cursor\`. Every answer has \`X-Request-Id\`: quote it when you contact KINAN.

### Authentication
Send your key in \`X-KINAN-API-KEY\`. Then either send your secret in \`X-KINAN-API-SECRET\`, or sign the request. Operations marked **Signature required** accept only a signature:
\`\`\`
X-KINAN-Timestamp: <Unix time in seconds>
X-KINAN-Nonce:     <16-64 random letters and digits, new for every request>
X-KINAN-Signature: hex(HMAC-SHA256(secret, timestamp + "." + nonce + "." + METHOD + "." + path-with-query + "." + hex(SHA-256(body))))
\`\`\`
The path starts at \`/api/v1\`. An empty body counts as an empty string. Use the API only from your server: never put the secret in an app or a web page.

### Limits
\`X-RateLimit-Limit\`, \`-Remaining\` and \`-Reset\` (per minute), \`X-Quota-Limit\` and \`-Remaining\` (per UTC day). On 429 wait for \`Retry-After\` seconds.

### Safe retries
Operations that need \`Idempotency-Key\` (8-128 characters) run once per key. Repeat a request with the same key and body after a timeout and you get the same result with \`Idempotent-Replayed: true\`.

### Webhooks
Every event is a POST with \`KINAN-Signature: t=<time>,v1=<hex HMAC-SHA256(signing secret, t + "." + body)>\`. Answer 2xx within 10 seconds. Failed deliveries are repeated for 24 hours with growing pauses. Events may arrive twice or out of order: use \`KINAN-Event-Id\` and \`data.version\`.

### Errors
\`application/problem+json\` with a stable \`code\`; \`errors\` lists every wrong field.`;
let cached = null;
function build() {
  if (cached) return cached;
  const paths = {};
  for (const r of require('./router').routes) {
    const p = `/api/v1${r.path.replace(/:(\w+)/g, '{$1}')}`; const error = (description) => ({ description, content: { 'application/problem+json': { schema: ref('Problem') } } });
    (paths[p] ||= {})[r.method.toLowerCase()] = {
      tags: [r.path.startsWith('/jobs') ? 'products' : r.module], operationId: `${r.method.toLowerCase()}${r.path.replace(/[:/_-]+(\w)/g, (_, c) => c.toUpperCase())}`, summary: r.summary,
      description: [r.description, r.scope && `Scope: \`${r.scope}\`.`, r.signed && '**Signature required.**'].filter(Boolean).join('\n\n'),
      security: r.signed ? [{ ApiKey: [], Timestamp: [], Nonce: [], Signature: [] }] : [{ ApiKey: [], ApiSecret: [] }, { ApiKey: [], Timestamp: [], Nonce: [], Signature: [] }],
      parameters: [...[...r.path.matchAll(/:(\w+)/g)].map((m) => ({ name: m[1], in: 'path', required: true, schema: { type: 'string' } })), ...(r.query || []).map((x) => ({ name: x.name, in: 'query', required: !!x.required, ...(x.description ? { description: x.description } : {}), schema: x.schema })), ...(r.idem ? [{ name: 'Idempotency-Key', in: 'header', required: true, description: 'Unique for every new request; reuse it for retries', schema: { type: 'string', minLength: 8, maxLength: 128 } }] : [])],
      ...(r.body ? { requestBody: { required: true, content: { 'application/json': { schema: r.body } } } } : {}),
      responses: { [r.ok[0]]: { description: 'Success', content: r.ok[1] === 'pdf' ? { 'application/pdf': { schema: { type: 'string', format: 'binary' } } } : { 'application/json': { schema: ref(r.ok[1]) } } }, 400: error('Invalid request'), 401: error('Key, secret or signature refused'), 403: error('Not allowed for this key'), 404: error('Not found'), ...(r.method === 'GET' ? {} : { 402: error('Not enough money in the wallet'), 409: error('Conflict with the current state'), 415: error('Not application/json'), 422: error('Understood, but not possible') }), 429: error('Rate limit or daily quota reached'), 503: error('Switched off or temporarily unavailable') }
    };
  }
  const header = (name, description) => ({ type: 'apiKey', in: 'header', name, description });
  cached = { openapi: '3.0.3', info: { title: 'KINAN Public & Partner API', version: '1.0.0', description: INTRO, contact: { name: 'KINAN COMMERCE LTD', url: 'https://kinan.shop' } }, servers: [{ url: config.publicBaseUrl }],
    tags: [['products', 'Import, read, refresh and clean up products'], ['warehouse', 'Addresses, inbound parcels, QC and consolidation'], ['shipping', 'Prices, shipments and tracking'], ['orders', 'Direct orders and orders from warehouse stock'], ['wallet', 'Prepaid balance'], ['reels', 'Short product reels'], ['webhooks', 'Events to your server'], ['sandbox', 'Test controls (sandbox keys only)']].map(([name, description]) => ({ name, description })),
    paths, components: { schemas: SCHEMAS, securitySchemes: { ApiKey: header('X-KINAN-API-KEY', 'kn_test_… or kn_live_…'), ApiSecret: header('X-KINAN-API-SECRET', 'kns_…'), Timestamp: header('X-KINAN-Timestamp'), Nonce: header('X-KINAN-Nonce'), Signature: header('X-KINAN-Signature') } }, 'x-scopes': SCOPES };
  for (const x of Object.values(cached.components.securitySchemes)) if (!x.description) delete x.description;
  return cached;
}
module.exports = { build };
