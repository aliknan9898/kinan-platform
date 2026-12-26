// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * DHL connection check for Kinan Ship and Kinan Shop (read-only: nothing is booked).
 *
 * - MyDHL API (DHL_API_KEY, DHL_API_SECRET, DHL_ACCOUNT): DDP rates on sample routes from the UK (Kinan Ship) and from
 *   China (the shop's warehouse), so the report shows whether the account may ship from both.
 * - Tracking (DHL_TRACKING_API_KEY): one lookup of a sample number; "not found" means the key works.
 *
 * Runs once ~25 s after start-up when a DHL key is set (DHL_SELFCHECK=0 turns it off) and from Admin → Kinan Ship.
 * Log lines start with [dhl-check]; they never contain keys, the account number or customer data.
 */
const dhl = require('./dhlProvider');
const tracking = require('./dhlTracking');
const { getJson } = require('./live');

const SAMPLE = (from, to) => ({ from, to, parcels: [{ weight_kg: 2, length_cm: 30, width_cm: 20, height_cm: 10 }], goods: { value: 60, description: 'Books', items: 1 }, chargeable_kg: 2 });
const LONDON = { country: 'GB', city: 'London', postal_code: 'SW1A 1AA' };
const GUANGZHOU = { country: 'CN', city: 'Guangzhou', postal_code: '510000' };
const ROUTES = [
  ['Kinan Ship GB→SA', SAMPLE(LONDON, { country: 'SA', city: 'Riyadh', postal_code: '11564' })],
  ['Kinan Ship GB→DE', SAMPLE(LONDON, { country: 'DE', city: 'Berlin', postal_code: '10115' })],
  ['Kinan Ship GB→US', SAMPLE(LONDON, { country: 'US', city: 'New York', postal_code: '10001' })],
  ['Kinan Shop CN→GB', SAMPLE(GUANGZHOU, LONDON)]
];

// Only with an import account: between two countries outside the account's own
const THIRD_COUNTRY = ['Kinan Ship CN→SA (third country)', SAMPLE(GUANGZHOU, { country: 'SA', city: 'Riyadh', postal_code: '11564' })];
const routes = () => (String(process.env.DHL_IMPORT_ACCOUNT || '').trim() ? [...ROUTES, THIRD_COUNTRY] : ROUTES);

let last = null;

async function run({ timeoutMs = 25000 } = {}) {
  const out = { at: new Date().toISOString(), rates: { configured: dhl.configured(), missing: dhl.missing(), env: process.env.DHL_TEST === '1' ? 'test' : 'production', labels: dhl.labelsOn(), routes: [] }, tracking: { configured: tracking.configured(), ok: null, error: null } };
  if (out.rates.configured) {
    for (const [name, shipment] of routes()) {
      const r = { route: name, account: dhl.accountFor(shipment.from.country).kind, offers: [], ddp: 0, error: null };
      try {
        const offers = await dhl.quote(shipment, { signal: AbortSignal.timeout(timeoutMs) });
        r.ddp = offers.filter((o) => o.ddp).length;
        r.offers = offers.map((o) => `${o.service} €${(o.cost_minor / 100).toFixed(2)} ${o.days_min}d ${o.ddp ? 'DDP' : 'terms unconfirmed'}`);
      } catch (e) { r.error = e.message; }
      out.rates.routes.push(r);
    }
  }
  if (out.tracking.configured) {
    try {
      await getJson('DHL tracking', `${process.env.DHL_TRACKING_API_URL || 'https://api-eu.dhl.com/track/shipments'}?trackingNumber=0000000000`, { signal: AbortSignal.timeout(timeoutMs), headers: { 'DHL-API-Key': process.env.DHL_TRACKING_API_KEY.trim() } });
      out.tracking.ok = true;
    } catch (e) {
      // 404 "no shipment found" is the expected answer for the sample number: the key was accepted
      if (/HTTP 404/.test(e.message)) out.tracking.ok = true; else { out.tracking.ok = false; out.tracking.error = e.message; }
    }
  }
  last = out;
  return out;
}

function log(res) {
  const lines = [];
  const r = res.rates;
  lines.push(`[dhl-check] MyDHL API: ${r.configured ? `connected (${r.env}), booking ${r.labels ? 'on' : 'off'}` : `not set (missing: ${r.missing.join(', ')})`}`);
  for (const x of r.routes) lines.push(`[dhl-check] ${x.route}${x.account === 'import' ? ' [import account]' : ''}: ${x.error ? `ERROR: ${x.error}` : x.offers.length ? x.offers.join(' | ') : 'no DHL products offered'}`);
  const t = res.tracking;
  lines.push(`[dhl-check] Tracking API: ${!t.configured ? 'not set (DHL_TRACKING_API_KEY)' : t.ok ? 'key accepted' : `ERROR: ${t.error}`}`);
  for (const l of lines) console.log(l);
  return lines;
}

function onStart(delayMs = 25000) {
  if ((!dhl.configured() && !tracking.configured()) || process.env.DHL_SELFCHECK === '0') return;
  setTimeout(() => { run().then(log).catch((e) => console.warn('[dhl-check] failed', e.message)); }, delayMs).unref();
}

module.exports = { run, log, onStart, ROUTES, last: () => last };
