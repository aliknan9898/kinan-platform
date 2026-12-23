// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
/* The full cycle with a sandbox key: import a product → register a warehouse parcel → shipping quote → order → delivery.
 *   KINAN_API_KEY=kn_test_... KINAN_API_SECRET=kns_... KINAN_API_BASE=http://localhost:3000 node docs/public-api/examples/full-cycle.mjs */
import { randomUUID } from 'node:crypto';
import { kinan } from './kinan-client.mjs';

const { KINAN_API_KEY: key, KINAN_API_SECRET: secret, KINAN_API_BASE: base } = process.env;
if (!key?.startsWith('kn_test_') || !secret) throw new Error('Set KINAN_API_KEY (kn_test_...) and KINAN_API_SECRET');
const api = kinan({ key, secret, ...(base ? { base } : {}) }); const once = () => ({ idempotencyKey: randomUUID() });
const eur = (m) => `EUR ${(m / 100).toFixed(2)}`; const run = Date.now().toString(36).toUpperCase();
const to = { country: 'DE', city: 'Berlin', postal_code: '10115' }; const address = { recipient: 'Test Recipient', line1: 'Example Street 1', ...to };
const ddp = (q) => q.options.find((o) => o.incoterm === 'DDP') || q.options[0];

await api('POST', '/sandbox/wallet/topup', { amount_minor: 50000 });

// 1. Import a product and wait for the background job
let job = await api('POST', '/products/import', { items: [{ source: 'cj', sku: `DEMO-${run}` }] });
for (let i = 0; i < 30 && job.state !== 'done'; i++) { await new Promise((r) => setTimeout(r, 1000)); job = await api('GET', `/jobs/${job.job_id}`); }
if (!job.results[0]?.ok) throw new Error(`Import failed: ${JSON.stringify(job)}`);
const product = await api('GET', `/products/${job.results[0].product_id}`); const variant = product.variants.find((v) => v.stock > 0);
console.log(`1. Imported "${product.title}", ${eur(variant.price_minor)}`);

// 2. Send goods to the warehouse: announce the parcel, let it arrive, ask for a quality check
const { data: [warehouse] } = await api('GET', '/warehouse/addresses');
const parcel = await api('POST', '/warehouse/inbound', { warehouse_id: warehouse.warehouse_id, tracking_number: `YT${run}`, items: [{ description: 'Desk lamp', quantity: 2, unit_value_minor: 1250 }] });
await api('POST', `/sandbox/parcels/${parcel.parcel_id}/arrive`, {}); // in production the warehouse does this
await api('POST', '/warehouse/qc-request', { parcel_id: parcel.parcel_id, types: ['qc'] });
const { data: [stored] } = await api('GET', `/warehouse/inventory?tracking_number=${parcel.tracking_number}`);
console.log(`2. Parcel ${stored.tracking_number} in stock: ${stored.weight_grams} g, ${stored.photos.length} photos`);

// 3. Quote and order the parcel, paid from the wallet
async function order(goods, ref) {
  const quote = await api('POST', '/shipping/quotes', { destination: to, ...goods }); const option = ddp(quote);
  console.log(`3. ${ref}: ${option.carrier} ${option.service}, ${option.days_min}-${option.days_max} days, ${eur(option.total_minor)} ${option.incoterm}`);
  const o = await api('POST', '/orders', { shipping_quote_id: quote.shipping_quote_id, option_id: option.option_id, external_order_ref: ref, payment_method: 'wallet', shipping_address: address }, once());
  console.log(`4. Order ${o.order_id}: ${eur(o.totals.payable_minor)}, ${o.status.payment}, ${o.status.fulfillment}`);
  return o;
}
const first = await order({ parcel_ids: [parcel.parcel_id] }, `WH-${run}`);
const second = await order({ items: [{ variant_id: variant.variant_id, quantity: 1 }] }, `DIRECT-${run}`);

// 5. Ship the first order and follow it to the door; cancel the second and get the money back
const shipment = await api('POST', '/shipping/shipments', { order_id: first.order_id }, once()); const label = await api('GET', `/shipping/shipments/${shipment.shipment_id}/label`);
for (let i = 0; i < 3; i++) await api('POST', `/sandbox/shipments/${shipment.shipment_id}/advance`, {});
console.log(`5. ${shipment.tracking_number}: ${(await api('GET', `/shipping/track/${shipment.tracking_number}`)).state} (label ${label.length} bytes)`);
const cancelled = await api('POST', `/orders/${second.order_id}/cancel`, { reason_code: 'customer_request' }, once());
console.log(`6. Order ${second.order_id}: ${cancelled.status.fulfillment}. Balance ${eur((await api('GET', '/wallet/balance')).balance_minor)}`);
