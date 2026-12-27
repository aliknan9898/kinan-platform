// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship's one list of carriers and logistics providers: what each can really do here, what it still needs, and its
 * status. A name in a catalogue is not an integration: an operation is listed only when code for it exists.
 *
 * Capability values:
 *   auto     the code calls the provider and it is switched on
 *   off      the code exists, but its settings are missing or its switch is off
 *   manual   staff do it on the provider's own site and record the result here
 *   elsewhere  done by another Kinan module (`module`), not offered in Kinan Ship quotes
 *   none     not available
 *
 * Status (status()): operational | limited | credentials_required | contract_pending | not_integrated | unavailable.
 * `operational` needs recent successful calls recorded by ./health.js; settings alone are never enough.
 */
const health = require('./health');
const settings = require('./settings');

const has = (...keys) => keys.every((k) => Boolean(String(process.env[k] || '').trim()));
const missing = (...keys) => keys.filter((k) => !has(k));
const flag = (k) => process.env[k] === '1';
const FRESH_MS = 7 * 86400e3;
const CAPS = ['quote', 'validate', 'book', 'cancel', 'label', 'documents', 'pickup', 'track', 'webhook'];
const needs = (...keys) => () => missing(...keys);
const built = (keys, on = true) => (on && has(...keys) ? 'auto' : 'off');

const DHL = ['DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT'];
const ARAMEX = ['ARAMEX_USERNAME', 'ARAMEX_PASSWORD', 'ARAMEX_ACCOUNT', 'ARAMEX_PIN'];
const UPS = ['UPS_CLIENT_ID', 'UPS_CLIENT_SECRET', 'UPS_ACCOUNT'];
const SENDCLOUD = ['SENDCLOUD_PUBLIC_KEY', 'SENDCLOUD_SECRET_KEY'];
const NSS = ['NSS_CLIENT_ID', 'NSS_CLIENT_SECRET'];
const CD = ['CHINADIVISION_APP_ID', 'CHINADIVISION_APP_SECRET'];
const viaTrack17 = () => built(['TRACK17_API_KEY']);
const tracked = () => ({ track: viaTrack17(), webhook: viaTrack17() });

/** quoteModule: a provider of src/ship used by quotes.js. contract: what must exist before any code can be written. */
const PROVIDERS = [
  { id: 'dhl', name: 'DHL Express', group: 'express', quoteModule: './dhlProvider', docs: 'public', missing: needs(...DHL), countries: 'Any origin and destination the DHL account allows',
    caps: () => ({ quote: built(DHL), book: built(DHL, flag('DHL_LABELS')), label: built(DHL, flag('DHL_LABELS')), documents: built(DHL, flag('DHL_LABELS')), pickup: built(DHL, flag('DHL_LABELS')), cancel: 'manual', ...tracked(), ...(has('DHL_TRACKING_API_KEY') ? { track: 'auto' } : {}) }),
    ddp: 'DD priced in the DHL answer for that product and route', gaps: ['Cancel a booked shipment', 'Direct DHL webhooks'] },
  { id: 'aramex', name: 'Aramex', group: 'express', quoteModule: './aramexProvider', docs: 'account', missing: needs(...ARAMEX), countries: 'Any origin and destination the Aramex account allows',
    caps: () => ({ quote: built(ARAMEX), book: 'manual', label: 'manual', cancel: 'manual', ...tracked() }),
    ddp: 'ARAMEX_DDP=1 and the route in ARAMEX_DDP_ROUTES', gaps: ['Booking and labels in Kinan Ship (shop orders have them in the warehouse screen)', 'Transit time from the carrier'] },
  { id: 'ups', name: 'UPS', group: 'express', quoteModule: './upsProvider', docs: 'public', missing: needs(...UPS), countries: 'Any origin and destination the UPS account allows',
    caps: () => ({ quote: built(UPS), book: 'manual', label: 'manual', cancel: 'manual', ...tracked(), ...(has('UPS_CLIENT_ID', 'UPS_CLIENT_SECRET') ? { track: 'auto' } : {}) }),
    ddp: 'Only UPS service 072 (Worldwide Economy DDP); other rates do not state who pays', gaps: ['Booking and labels', 'First test with a real UPS account'] },
  { id: 'sf', name: 'SF International', group: 'express', docs: 'account', contract: 'SF account and API access', caps: tracked, gaps: ['Rates, booking and labels'] },
  { id: 'cainiao', name: 'Cainiao', group: 'china', docs: 'account', contract: 'Cainiao partner contract and API access', caps: tracked, gaps: ['Rates, booking and labels'] },
  { id: 'yunexpress', name: 'YunExpress', group: 'china', docs: 'account', contract: 'YunExpress customer code and API secret', caps: tracked, gaps: ['Rates, booking and labels'] },
  { id: '4px', name: '4PX', group: 'china', docs: 'account', missing: needs('FOURPX_APP_KEY', 'FOURPX_APP_SECRET'), module: 'services/carriers/adapters.js',
    caps: () => ({ book: 'elsewhere', ...tracked() }), gaps: ['Rates and labels', 'Consolidation code is unverified and runs as a simulation (CARRIER_MOCK_MODE)'] },
  { id: 'china_post', name: 'China Post / EMS', group: 'china', docs: 'account', contract: 'China Post contract through a branch or agent', caps: tracked, gaps: ['Rates, booking and labels'] },
  // Their API has no shipping prices, so Kinan Ship can never quote it; the shop uses it as a warehouse
  { id: 'chinadivision', name: 'ChinaDivision', group: 'fulfilment', docs: 'account', missing: needs(...CD), module: 'services/chinadivision.js', countries: 'Kinan products stored in its China warehouses',
    caps: () => { const on = has(...CD) && process.env.CHINADIVISION_WRITES === 'true' ? 'elsewhere' : 'off'; return { book: on, cancel: on, track: has(...CD) ? 'elsewhere' : 'off', webhook: has(...CD, 'CHINADIVISION_WEBHOOK_TOKEN', 'CHINADIVISION_WEBHOOK_AES_KEY') ? 'elsewhere' : 'off' }; },
    ddp: 'Not stated by their API', gaps: ['Shipping prices, stock levels and choice of shipping method are not in their API', 'First test with the real account'] },
  { id: 'easypost', name: 'EasyPost', group: 'aggregator', quoteModule: './easypostProvider', docs: 'public', missing: needs('EASYPOST_API_KEY'), countries: 'Depends on the carriers enabled in the EasyPost account',
    caps: () => ({ quote: built(['EASYPOST_API_KEY']), book: built(['EASYPOST_API_KEY'], flag('EASYPOST_LABELS')), label: built(['EASYPOST_API_KEY'], flag('EASYPOST_LABELS')), cancel: 'manual', ...tracked() }),
    ddp: 'An Incoterm on the individual rate; the documented rate has none', gaps: ['Label refund', 'Collection'] },
  { id: 'easyship', name: 'Easyship', group: 'aggregator', quoteModule: './easyshipProvider', docs: 'public', missing: needs('EASYSHIP_API_TOKEN'), countries: 'Depends on the couriers enabled in the Easyship account',
    caps: () => ({ quote: built(['EASYSHIP_API_TOKEN']), book: 'manual', label: 'manual', cancel: 'manual', ...tracked() }), ddp: 'incoterms on the individual rate', gaps: ['Booking and labels'] },
  { id: 'eurosender', name: 'Eurosender', group: 'aggregator', quoteModule: './eurosenderProvider', docs: 'public', missing: needs('EUROSENDER_API_KEY'), countries: 'Europe',
    caps: () => ({ quote: built(['EUROSENDER_API_KEY']), book: 'manual', label: 'manual', cancel: 'manual', ...tracked() }), ddp: 'None: the quote has no Incoterm', gaps: ['Booking and labels'] },
  { id: 'sendcloud', name: 'Sendcloud', group: 'aggregator', quoteModule: './sendcloudProvider', docs: 'public', missing: needs(...SENDCLOUD), countries: 'From Austria, Belgium, France, Germany, Italy, the Netherlands, Spain and the UK; not from Malta or China',
    caps: () => { const on = built(SENDCLOUD, flag('SENDCLOUD_LABELS')); return { quote: built(SENDCLOUD), book: on, label: on, documents: on, cancel: 'manual', ...tracked() }; },
    ddp: 'None: DAP or DDU on the individual option; DDP needs a direct carrier contract', gaps: ['Collection', 'Cancel a label', 'Labels to countries that need a state or province', 'Written permission to ship for Kinan Ship customers', 'Whether prices include VAT', 'First test with the real account'] },
  { id: 'nss', name: 'NextSmartShip', group: 'fulfilment', quoteModule: './nssProvider', reference: true, docs: 'account', missing: needs(...NSS), module: 'services/nss.js', countries: 'China to 9 countries (reference prices)',
    caps: () => ({ quote: 'none', book: 'elsewhere', label: 'elsewhere', ...tracked(), webhook: has(...NSS) ? 'elsewhere' : 'off' }), ddp: 'None: prices were read by hand', gaps: ['Live rates before an order exists', 'Booking from Kinan Ship'] },
  { id: 'maltapost', name: 'MaltaPost', group: 'postal', quoteModule: './maltapostProvider', docs: 'account', missing: () => require('./maltapostProvider').missing(), countries: 'From Malta to every country with a price, except the USA',
    caps: () => { const on = require('./maltapostProvider').configured(); return { quote: on ? 'auto' : 'off', validate: on ? 'auto' : 'off', book: on ? 'auto' : 'off', label: 'manual', cancel: 'manual', ...tracked() }; }, ddp: 'Never outside the EU: always DAP', gaps: ['Label and payment by API', 'Transit time from the carrier'] },
  { id: 'cj', name: 'CJ Dropshipping', group: 'fulfilment', docs: 'public', missing: () => (require('../cj/client').enabled() ? [] : ['CJ_API_KEY']), module: 'services/cj.js', countries: 'CJ products only',
    caps: () => { const on = require('../cj/client').enabled() ? 'elsewhere' : 'off'; return { quote: on, book: on, cancel: on, track: on, webhook: on }; }, ddp: 'Not stated by CJ', gaps: ['CJ prices shipping only for its own products, so it is used by the shop and not by Kinan Ship quotes'] },
  { id: 'sfc', name: 'SFC (SendFromChina)', group: 'fulfilment', docs: 'account', missing: () => (process.env.SFC_RATES_ENABLED === 'true' ? require('../services/carriers/sfcRates').missingSettings() : ['SFC_RATES_ENABLED']), module: 'services/carriers/sfcRates.js', countries: 'From China',
    caps: () => ({ quote: 'elsewhere', book: 'elsewhere', ...tracked() }), ddp: 'Not stated by the rate', gaps: ['Kinan Ship quotes and booking'] },
  { id: 'track17', name: '17TRACK', group: 'tracking', docs: 'public', missing: needs('TRACK17_API_KEY'), countries: 'Worldwide',
    caps: tracked, ddp: 'Tracking only: never evidence of prices or terms', gaps: [] }
];
const BY_ID = new Map(PROVIDERS.map((p) => [p.id, p]));
const get = (id) => BY_ID.get(id) || null;

const capabilities = (p) => ({ ...Object.fromEntries(CAPS.map((c) => [c, 'none'])), ...(p.quoteModule && !p.reference ? { validate: 'auto' } : {}), ...p.caps() });
const active = (id) => !settings.get().providers_off.includes(id);

/** The honest status of a provider. See the top of this file. */
function status(p, now = Date.now()) {
  const applied = settings.get().applications.includes(p.id);
  if (p.contract) return applied ? 'contract_pending' : 'not_integrated';
  if (p.missing().length) return applied ? 'contract_pending' : 'credentials_required';
  const h = health.of(p.id); const ops = Object.values(h);
  const broken = ops.find((o) => o.error_at > (o.ok_at || 0) && ['outage', 'credentials'].includes(o.kind));
  if (broken?.kind === 'credentials') return 'credentials_required';
  if (broken || health.paused(p.id)) return 'unavailable';
  const fresh = (op) => h[op]?.ok_at > now - FRESH_MS;
  const c = capabilities(p);
  if (p.group === 'tracking') return fresh('track') ? 'operational' : 'limited';
  return c.quote === 'auto' && c.book === 'auto' && fresh('quote') && h.book?.ok_at && !(h.book.error_at > h.book.ok_at) ? 'operational' : 'limited';
}

/** Admin: everything about a provider except values of settings. */
function view(p) {
  const h = health.of(p.id); const last = (k) => Math.max(0, ...Object.values(h).map((o) => o[k] || 0)) || null;
  return { id: p.id, name: p.name, group: p.group, status: status(p), active: active(p.id), can_switch: Boolean(p.quoteModule), can_test: Boolean((p.quoteModule && !p.reference) || p.id === 'track17') && !p.missing().length,
    capabilities: capabilities(p), missing: p.missing ? p.missing() : [], contract: p.contract || null, applied: settings.get().applications.includes(p.id), docs: p.docs, module: p.module || null, countries: p.countries || null,
    ddp: p.ddp || null, gaps: p.gaps, last_ok: last('ok_at'), last_error: last('error_at'), error: Object.values(h).sort((a, b) => (b.error_at || 0) - (a.error_at || 0))[0]?.error || null };
}
const list = () => PROVIDERS.map(view);
/** Customers and apps: names and what works today. No settings, reasons or internal modules. */
const publicList = () => PROVIDERS.filter((p) => p.group !== 'tracking' && !p.reference && active(p.id)).map((p) => ({ p, c: capabilities(p) })).filter(({ p, c }) => c.quote === 'auto' && !p.missing().length)
  .map(({ p, c }) => ({ id: p.id, name: p.name, group: p.group, quotes: true, online_booking: c.book === 'auto', tracking: c.track === 'auto' }));

module.exports = { PROVIDERS, CAPS, get, capabilities, status, active, list, view, publicList };
