// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship: shipping companies as separate systems, and their shipping lines.
 *
 * Every company (a forwarder or carrier Kinan has a price list from) keeps its own lines, prices, departures, profit and switch.
 * Each company is its own quote provider, so switching one off or removing it never touches another; ./quotes.js asks them all
 * next to the carriers connected by API and puts the prices in one list.
 *
 * A line leaves from Kinan's warehouses only: it is offered for parcels in our storage (`shipment.warehouse_key`, set by the
 * server), never for a parcel at a customer's address. Its terms are DDP or DAP only with the contract or price list reference
 * as evidence (./terms.js); without one the offer is shown as unconfirmed and cannot be booked. Staff book it by hand.
 *
 * Departure days and closing times are Chinese time (UTC+8, no summer time).
 */
const db = require('../db');
const { httpError } = require('../auth');
const countries = require('../countries');

const MODES = { air: 'Air', express: 'Express', rail: 'Rail', sea: 'Sea', road: 'Road' };
const CURRENCIES = ['CNY', 'USD', 'EUR', 'GBP'];
const CN = 8 * 3600e3; const DAY = 86400e3;
const MAX_COMPANIES = 60; const MAX_LINES = 400; const LOOKAHEAD = 120;
const CLOSURES = 'set_ship_closures';
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && Number.isFinite(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
const cnDay = (at) => new Date(at + CN).toISOString().slice(0, 10);
const startOf = (day) => Date.parse(`${day}T00:00:00Z`) - CN;
const plus = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const weekday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();

/** A number from a form; `null` only when it may be left empty. */
function num(v, { min, max, what, whole = false, empty = false }) {
  if ((v === undefined || v === null || v === '') && empty) return null;
  const n = ['number', 'string'].includes(typeof v) && v !== '' ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < min || n > max || (whole && !Number.isInteger(n))) throw httpError(400, `${what}: from ${min} to ${max}`);
  return n;
}

// ------------------------------------------------------------------ companies
function companyFields(b, old = {}) {
  const has = (k) => Object.hasOwn(b, k); const out = { ...old };
  if (has('name') || !old.name) { out.name = text(b.name, 60); if (out.name.length < 2) throw httpError(400, 'Write the name of the company'); }
  if (has('contract_ref')) out.contract_ref = text(b.contract_ref, 80) || null;
  if (has('contact')) out.contact = text(b.contact, 160) || null;
  if (has('margin_pct')) out.margin_pct = num(b.margin_pct, { min: 0, max: 100, what: 'Profit (%)', empty: true });
  if (has('min_profit_minor')) out.min_profit_minor = num(b.min_profit_minor, { min: 0, max: 10000, whole: true, what: 'Minimum profit in cents', empty: true });
  if (has('active')) { if (typeof b.active !== 'boolean') throw httpError(400, 'Choose on or off'); out.active = b.active; }
  return out;
}
const body = (b) => (b && typeof b === 'object' && !Array.isArray(b) ? b : {});
const company = (id) => { const c = db.ship_companies.get(String(id || '')); if (!c) throw httpError(404, 'Company not found'); return c; };
function saveCompany(id, b, user) {
  const old = id ? company(id) : null;
  if (!old && db.ship_companies.peek().length >= MAX_COMPANIES) throw httpError(400, `Up to ${MAX_COMPANIES} companies`);
  const next = companyFields(body(b), old || { active: false, margin_pct: null, min_profit_minor: null, contract_ref: null, contact: null });
  if (db.ship_companies.find((c) => c.id !== old?.id && c.name.toLowerCase() === next.name.toLowerCase())) throw httpError(409, 'This company is already in the list');
  const doc = { ...next, updated_by: user?.id || null };
  return old ? db.ship_companies.update(old.id, doc) : db.ship_companies.insert(doc);
}
/** Bookings keep their own copy of the offer, so a company can go without touching them. */
function removeCompany(id) {
  const c = company(id);
  for (const l of db.ship_lines.peek((x) => x.company_id === c.id)) db.ship_lines.remove(l.id);
  db.ship_companies.remove(c.id);
  return { removed: c.id };
}

// ------------------------------------------------------------------ lines
function days(v) {
  const list = [...new Set((Array.isArray(v) ? v : []).map(Number))].sort();
  if (!list.length || !list.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) throw httpError(400, 'Choose at least one departure day');
  return list;
}
function lineFields(b, known) {
  const out = { name: text(b.name, 80), mode: Object.hasOwn(MODES, b.mode) ? b.mode : null, notes: text(b.notes, 300) || null };
  if (out.name.length < 2) throw httpError(400, 'Write the name of the line');
  if (!out.mode) throw httpError(400, 'Choose how it travels');
  const to = [...new Set((Array.isArray(b.countries) ? b.countries : String(b.countries || '').split(/[\s,;]+/)).map((c) => String(c).trim().toUpperCase()).filter(Boolean))];
  const open = new Set(countries.publicMarkets().map(([c]) => c));
  const bad = to.filter((c) => !open.has(c));
  if (!to.length) throw httpError(400, 'Choose at least one destination country');
  if (bad.length) throw httpError(400, `Kinan does not deliver to: ${bad.slice(0, 10).join(', ')}`);
  out.countries = to;
  out.warehouse_keys = [...new Set((Array.isArray(b.warehouse_keys) ? b.warehouse_keys : []).map(String).filter(Boolean))];
  const missing = out.warehouse_keys.filter((k) => !known.includes(k));
  if (missing.length) throw httpError(400, 'Choose a warehouse from the list');
  out.departs = days(b.departs);
  out.cutoff_days = num(b.cutoff_days ?? 1, { min: 0, max: 14, whole: true, what: 'Closing, days before departure' });
  out.cutoff_hour = num(b.cutoff_hour ?? 18, { min: 0, max: 23, whole: true, what: 'Closing hour' });
  out.days_min = num(b.days_min, { min: 1, max: 120, whole: true, what: 'Shortest delivery time in days' });
  out.days_max = num(b.days_max, { min: 1, max: 120, whole: true, what: 'Longest delivery time in days' });
  if (out.days_max < out.days_min) throw httpError(400, 'The longest delivery time is shorter than the shortest');
  const r = body(b.rate); const money = (k, what, more = {}) => num(r[k], { min: 0, max: 100000, what, ...more });
  if (!CURRENCIES.includes(r.currency)) throw httpError(400, 'Choose the currency of the price list');
  out.rate = {
    currency: r.currency, first_g: num(r.first_g, { min: 1, max: 70000, whole: true, what: 'First weight in grams' }), first_price: money('first_price', 'Price of the first weight', { min: 0.01 }),
    step_g: num(r.step_g, { min: 1, max: 70000, whole: true, what: 'Next weight step in grams' }), step_price: money('step_price', 'Price of each next step'),
    fee: money('fee', 'Fixed fee per shipment', { empty: true }) || 0, fuel_pct: num(r.fuel_pct, { min: 0, max: 100, what: 'Fuel surcharge (%)', empty: true }) || 0,
    min_g: num(r.min_g, { min: 1, max: 70000, whole: true, what: 'Smallest charged weight in grams', empty: true }) || 1, max_g: num(r.max_g, { min: 1, max: 70000, whole: true, what: 'Largest parcel in grams', empty: true }) || 30000,
    divisor: num(Number(r.divisor) === 0 ? null : r.divisor, { min: 1000, max: 20000, whole: true, what: 'Volume divisor (0 = real weight only)', empty: true })
  };
  if (out.rate.max_g < out.rate.min_g) throw httpError(400, 'The largest parcel is lighter than the smallest charged weight');
  out.incoterm = ['DDP', 'DAP'].includes(b.incoterm) ? b.incoterm : null;
  out.tracked = b.tracked !== false;
  out.valid_until = b.valid_until ? String(b.valid_until) : null;
  if (out.valid_until && !isDate(out.valid_until)) throw httpError(400, 'Choose a valid end date');
  out.active = b.active === true;
  return out;
}
const line = (id) => { const l = db.ship_lines.get(String(id || '')); if (!l) throw httpError(404, 'Line not found'); return l; };
async function saveLine(id, b, user) {
  const old = id ? line(id) : null; const input = body(b);
  const c = company(old ? old.company_id : input.company_id);
  const warehouses = await require('../services/customerWarehouses').staffList();
  if (!old && db.ship_lines.peek().length >= MAX_LINES) throw httpError(400, `Up to ${MAX_LINES} lines`);
  const { id: _, created_at, updated_at, ...before } = old || {};
  const merged = { ...before, ...input, ...(input.rate ? { rate: { ...before.rate, ...body(input.rate) } } : {}) };
  // A volume divisor of "none" is kept as null; it must not come back as an empty field that was never answered
  const doc = { ...lineFields(merged, [...warehouses.flatMap((w) => [w.key, ...(w.aliases || [])]), ...(old?.warehouse_keys || [])]), company_id: c.id, updated_by: user?.id || null };
  return old ? db.ship_lines.update(old.id, doc) : db.ship_lines.insert(doc);
}
function removeLine(id) { const l = line(id); db.ship_lines.remove(l.id); return { removed: l.id }; }
const expired = (l, now = Date.now()) => Boolean(l.valid_until && l.valid_until < cnDay(now));
const linesOf = (companyId) => db.ship_lines.peek((l) => l.company_id === companyId);

// ------------------------------------------------------------------ schedule
/** Days without departures, for every company (Chinese New Year, Golden Week …). */
const closures = () => db.settings.get(CLOSURES)?.list || [];
function saveClosures(list) {
  if (!Array.isArray(list) || list.length > 40) throw httpError(400, 'Up to 40 closed periods');
  const next = list.map((x) => { const c = { from: String(x?.from || ''), to: String(x?.to || ''), note: text(x?.note, 60) || null }; if (!isDate(c.from) || !isDate(c.to) || c.to < c.from) throw httpError(400, 'Each closed period needs a first and a last day'); return c; }).sort((a, b) => a.from.localeCompare(b.from));
  if (db.settings.get(CLOSURES)) db.settings.update(CLOSURES, { list: next }); else db.settings.insert({ id: CLOSURES, list: next });
  return next;
}
/** The next departures that can still be reached: { departs_on, cutoff_at, arrives_from, arrives_to }. */
function departures(l, { now = Date.now(), count = 1 } = {}) {
  const out = []; const shut = closures(); const today = cnDay(now);
  for (let i = 0; i < LOOKAHEAD && out.length < count; i++) {
    const day = plus(today, i);
    if (!l.departs.includes(weekday(day)) || shut.some((c) => day >= c.from && day <= c.to)) continue;
    const cutoff_at = startOf(plus(day, -l.cutoff_days)) + l.cutoff_hour * 3600e3;
    if (cutoff_at <= now) continue;
    out.push({ departs_on: day, cutoff_at, arrives_from: addWorkingDays(day, l.days_min), arrives_to: addWorkingDays(day, l.days_max) });
  }
  return out;
}
/** Delivery times are working days, like everywhere in Kinan Ship. */
function addWorkingDays(day, n) { let d = day; for (let i = 0; i < n;) { d = plus(d, 1); if (![0, 6].includes(weekday(d))) i += 1; } return d; }
function workingDaysUntil(now, day) { let n = 0; for (let d = cnDay(now); d < day; d = plus(d, 1)) if (![0, 6].includes(weekday(plus(d, 1)))) n += 1; return n; }

// ------------------------------------------------------------------ price
/** What the company charges Kinan for these parcels, in the currency of its price list; null when a parcel does not fit. */
function cost(l, parcels) {
  const r = l.rate; let sum = r.fee; let billed = 0;
  for (const p of parcels) {
    const real = Math.ceil(p.weight_kg * 1000 - 1e-6); if (real > r.max_g) return null;
    const volume = r.divisor && p.length_cm > 0 && p.width_cm > 0 && p.height_cm > 0 ? Math.ceil(p.length_cm * p.width_cm * p.height_cm / r.divisor * 1000 - 1e-6) : 0;
    const g = Math.max(real, volume, r.min_g); billed += g;
    sum += (r.first_price + Math.max(0, Math.ceil((g - r.first_g) / r.step_g)) * r.step_price) * (1 + r.fuel_pct / 100);
  }
  return { amount: Math.ceil(sum * 100 - 1e-6) / 100, currency: r.currency, billed_g: billed };
}

/** Euro cents. Yuan at the rate Kinan reckons its buying costs with (services/fx.js: the day's rate less a safety margin). */
function eurMinor({ amount, currency }) {
  const { config } = require('../config'); const { offerEurMinor } = require('./ddp');
  return currency === 'CNY' ? offerEurMinor(amount / config.cnyRate, config.currency) : offerEurMinor(amount, currency);
}
/** The row ./quotes.js expects for one line, or null when the line does not take this shipment. */
function row(c, l, shipment, now = Date.now()) {
  if (!l.active || expired(l, now) || !l.countries.includes(shipment.to.country)) return null;
  const next = departures(l, { now })[0]; const price = next && cost(l, shipment.parcels);
  if (!price) return null;
  const wait = workingDaysUntil(now, next.departs_on);
  return {
    code: l.id, carrier: c.name, service: l.name, cost_minor: eurMinor(price), currency: 'EUR', days_min: wait + l.days_min, days_max: wait + l.days_max,
    pickup: true, tracked: l.tracked, price_list: true, departure: { departs_on: next.departs_on, cutoff_at: next.cutoff_at },
    margin_pct: c.margin_pct, min_profit_minor: c.min_profit_minor,
    terms: l.incoterm && c.contract_ref ? { incoterm: l.incoterm, evidence: { source: 'contract', field: 'price_list', value: c.contract_ref } } : { incoterm: null, evidence: null }
  };
}
/** One quote provider per company that is switched on. */
function providers() {
  return db.ship_companies.all((c) => c.active && linesOf(c.id).some((l) => l.active)).map((c) => ({
    id: `co-${c.id}`, name: c.name, company: true, configured: () => true, missing: () => [],
    services: () => linesOf(c.id).filter((l) => l.active).map((l) => ({ code: l.id, carrier: c.name, service: l.name })),
    async quote(shipment) {
      if (!shipment.warehouse_key) return [];
      const w = (await require('../services/customerWarehouses').staffList()).find((x) => x.key === shipment.warehouse_key || (x.aliases || []).includes(shipment.warehouse_key));
      if (!w) return [];
      const names = [w.key, ...(w.aliases || [])];
      // Without a chosen warehouse a line serves every warehouse in China, never one in another country
      return linesOf(c.id).filter((l) => (l.warehouse_keys.length ? l.warehouse_keys.some((k) => names.includes(k)) : w.country === 'CN')).map((l) => row(c, l, shipment)).filter((x) => x && x.cost_minor > 0);
    }
  }));
}

// ------------------------------------------------------------------ views
/** Admin: every company with its lines, their next departures and what stops them from being offered. */
function adminList(now = Date.now()) {
  return db.ship_companies.all().sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({
    ...c, lines: linesOf(c.id).sort((a, b) => a.name.localeCompare(b.name)).map((l) => ({
      ...l, next: departures(l, { now, count: 3 }), expired: expired(l, now), expires_soon: Boolean(l.valid_until && !expired(l, now) && l.valid_until <= plus(cnDay(now), 7)),
      problem: !c.active ? 'company_off' : !l.active ? 'line_off' : expired(l, now) ? 'expired' : !l.incoterm || !c.contract_ref ? 'terms' : null
    }))
  }));
}
/** The coming departures of the lines in use, soonest closing first. No prices. */
function schedule({ now = Date.now(), days: ahead = 14 } = {}) {
  const until = plus(cnDay(now), ahead);
  return db.ship_companies.all((c) => c.active).flatMap((c) => linesOf(c.id).filter((l) => l.active && !expired(l, now)).flatMap((l) => departures(l, { now, count: ahead }).filter((d) => d.departs_on <= until)
    .map((d) => ({ line_id: l.id, company: c.name, line: l.name, mode: l.mode, countries: l.countries, warehouse_keys: l.warehouse_keys, ...d })))).sort((a, b) => a.cutoff_at - b.cutoff_at || a.company.localeCompare(b.company));
}

module.exports = { MODES, CURRENCIES, saveCompany, removeCompany, saveLine, removeLine, closures, saveClosures, departures, cost, row, providers, adminList, schedule, cnDay };
