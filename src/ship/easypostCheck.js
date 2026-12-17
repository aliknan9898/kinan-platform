// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * EasyPost connection check for Kinan Ship (read-only: nothing is bought).
 *
 * Lists the carrier accounts and asks for DDP rates on sample routes from the UK, then reports per route which
 * carriers answered, which offers Kinan would show (door to door + DDP) and EasyPost's own notes on carriers that
 * gave no rate. Runs once, 20 seconds after start-up, when EASYPOST_API_KEY is set (EASYPOST_SELFCHECK=0 turns it
 * off), and on demand from Admin (GET /api/admin/ship/easypost-check). The log shows the key mode (test or
 * production, from its prefix) but never the key, and only the sample addresses below (no customer data).
 */
const ep = require('./easypostProvider');

const SAMPLE = (to) => ({
  from: { country: 'GB', city: 'London', postal_code: 'NW1 2DB', line1: '96 Euston Road' }, to,
  parcels: [{ weight_kg: 2, length_cm: 30, width_cm: 20, height_cm: 10 }], goods: { value: 60, description: 'Books', items: 1, hs_code: '490199' }, chargeable_kg: 2
});
const ROUTES = [
  ['GB→SA', SAMPLE({ country: 'SA', city: 'Riyadh', postal_code: '11564', line1: 'King Fahd Road' })],
  ['GB→DE', SAMPLE({ country: 'DE', city: 'Berlin', postal_code: '10115', line1: 'Invalidenstrasse 43' })],
  ['GB→US', SAMPLE({ country: 'US', city: 'New York', postal_code: '10001', region: 'NY', line1: '421 8th Avenue' })]
];

let last = null;

async function run({ timeoutMs = 25000 } = {}) {
  const out = { at: new Date().toISOString(), configured: ep.configured(), key_mode: ep.keyMode(), carriers: [], routes: [], error: null };
  if (!out.configured) { out.error = 'EASYPOST_API_KEY is not set on this service'; return out; }
  // The carrier account list needs a production key; with a test key the rates below still say which carriers answer.
  try { out.carriers = await ep.carrierAccounts({ signal: AbortSignal.timeout(timeoutMs) }); } catch (e) { out.carriers_note = e.message; }
  for (const [name, shipment] of ROUTES) {
    const r = { route: name, rates: 0, shown: [], left_out: [], notes: [], error: null };
    try {
      const j = await ep.rawQuote(shipment, { signal: AbortSignal.timeout(timeoutMs) });
      r.rates = (j.rates || []).length;
      r.notes = ep.notesOf(j);
      for (const o of ep.offersOf(j)) {
        const line = `${o.carrier} ${o.service} €${(o.cost_minor / 100).toFixed(2)} ${o.days_min}-${o.days_max}d${o.days_typical ? ' (typical)' : ''}`;
        (o.ddp && o.pickup ? r.shown : r.left_out).push(line);
      }
    } catch (e) { r.error = e.message; }
    out.routes.push(r);
  }
  last = out;
  return out;
}

function log(res) {
  const lines = [`[easypost-check] key=${res.key_mode} carriers=${res.carriers.map((c) => `${c.readable}${c.ddp ? '(DDP)' : ''}`).join(', ') || (res.carriers_note ? '(list needs a production key)' : '—')}${res.error ? ` ERROR: ${res.error}` : ''}`];
  for (const r of res.routes) {
    lines.push(`[easypost-check] ${r.route}: rates=${r.rates} shown=${r.shown.length}${r.error ? ` ERROR: ${r.error}` : ''}`);
    if (r.shown.length) lines.push(`[easypost-check] ${r.route} shown: ${r.shown.join(' | ')}`);
    if (r.left_out.length) lines.push(`[easypost-check] ${r.route} left out (not DDP door to door): ${r.left_out.join(' | ')}`);
    if (r.notes.length) lines.push(`[easypost-check] ${r.route} notes: ${r.notes.join(' | ')}`);
  }
  for (const l of lines) console.log(l);
  return lines;
}

/** Once after start-up (never blocks start-up, never throws). */
function onStart(delayMs = 20000) {
  if (!ep.configured() || process.env.EASYPOST_SELFCHECK === '0') return;
  setTimeout(() => { run().then(log).catch((e) => console.warn('[easypost-check] failed', e.message)); }, delayMs).unref();
}

module.exports = { run, log, onStart, ROUTES, last: () => last };
