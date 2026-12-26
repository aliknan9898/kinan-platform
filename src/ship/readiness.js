// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship go-live checklist for Admin → Kinan Ship (read-only).
 *
 * Each item has a stable id, a state ('ok' | 'todo' | 'info') and short facts. The admin page turns the id and state
 * into a fixed sentence (translated there) with the next step. Nothing here returns a key, an account number or
 * customer data: only whether a setting is present, its mode, and the result of the last connection check.
 */
const { config } = require('../config');
const stripe = require('../payments/stripe');
const settings = require('./settings');
const dhl = require('./dhlProvider');
const tracking = require('./dhlTracking');
const easypost = require('./easypostProvider');
const dhlCheck = require('./dhlCheck');
const easypostCheck = require('./easypostCheck');
const ddp = require('./ddp');

const set = (name) => Boolean(String(process.env[name] || '').trim());

function dhlRatesItem() {
  if (!dhl.configured()) return { id: 'dhl_rates', state: 'todo', missing: dhl.missing() };
  const c = dhlCheck.last();
  const routes = c ? c.rates.routes.map((r) => ({ route: r.route, ok: !r.error && r.ddp > 0, error: r.error || (r.offers.length && !r.ddp ? 'DHL gave prices without confirming Duties & Taxes Paid (DD)' : null), offers: r.offers.length })) : null;
  const allOk = Boolean(routes && routes.length && routes.every((r) => r.ok));
  return { id: 'dhl_rates', state: allOk ? 'ok' : 'todo', env: process.env.DHL_TEST === '1' ? 'test' : 'production', checked_at: c?.at || null, routes };
}

function items() {
  const s = settings.get();
  const c = easypostCheck.last();
  const stripeOn = !stripe.demoMode();
  return [
    { id: 'stripe', state: stripeOn && stripe.keyMode() === 'live' ? 'ok' : 'todo', mode: stripeOn ? stripe.keyMode() : 'demo' },
    { id: 'stripe_webhook', state: stripe.webhookSecrets().length ? 'ok' : 'todo' },
    dhlRatesItem(),
    { id: 'dhl_booking', state: dhl.labelsOn() ? 'ok' : 'todo' },
    { id: 'dhl_tracking', state: tracking.configured() ? (dhlCheck.last()?.tracking.ok === false ? 'todo' : 'ok') : 'todo', checked: dhlCheck.last()?.tracking.ok ?? null },
    { id: 'easypost', state: !easypost.configured() ? 'info' : c && c.routes.some((r) => r.shown.length) ? 'ok' : 'info', configured: easypost.configured(), key_mode: easypost.configured() ? easypost.keyMode() : null, checked_at: c?.at || null, shown: c ? c.routes.reduce((n, r) => n + r.shown.length, 0) : null },
    { id: 'email', state: config.mail.brevoKey && config.mail.from ? 'ok' : 'todo' },
    { id: 'tax', state: ddp.prepaidScheme('MT', 1) || set('UK_VAT_NUMBER') ? 'ok' : 'info', eu_ioss: Boolean(ddp.prepaidScheme('MT', 1)), uk_vat: set('UK_VAT_NUMBER') },
    { id: 'stamp', state: require('../services/ops').approvedStampIssuer() ? 'ok' : 'todo' },
    { id: 'preview', state: s.preview ? 'ok' : 'todo' }
  ];
}

/** Customers can be let in only when payment, a live DHL connection with booking, and email all work. */
function view() {
  const list = items();
  const need = ['stripe', 'stripe_webhook', 'dhl_rates', 'dhl_booking', 'email', 'stamp'];
  const ready = need.every((id) => list.find((x) => x.id === id).state === 'ok');
  return { ready, items: list };
}

/** Runs both connection checks now (read-only quotes, nothing is booked) and returns the updated checklist. */
async function check() {
  const tasks = [];
  if (dhl.configured() || tracking.configured()) tasks.push(dhlCheck.run().then(dhlCheck.log));
  if (easypost.configured()) tasks.push(easypostCheck.run().then(easypostCheck.log));
  await Promise.allSettled(tasks);
  return view();
}

module.exports = { view, check, items };
