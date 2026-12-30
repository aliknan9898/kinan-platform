// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * The warehouses customers may send parcels to, each with their Kinan ID on the address.
 *
 * Kinan's warehouse addresses live in several places (server settings, NSS, the API Control Center). They are
 * collected here as candidates (Libya's own market data stays separate; its warehouses can be added by hand); NONE is shown or emailed to customers until an admin switches it on, because a parcel
 * sent to a warehouse that is not expecting customer parcels can be refused or lost.
 */
const db = require('../db');
const { config } = require('../config');
const { httpError } = require('../auth');

const ID = 'set_customer_warehouses';
const COUNTRY = /^[A-Z]{2}$/;
const FIELDS = { name: [80, 1], country: [2, 1], recipient: [80, 1], line1: [160, 1], line2: [160], city: [80, 1], region: [80], postal_code: [20], phone: [30], local_address: [240], hours: [80] };
const MAX_CUSTOM = 200;
const settings = () => ({ enabled: {}, custom: [], ...(db.settings.get(ID) || {}) });

/** MALTA_WAREHOUSE (Render): Kinan's storage and consolidation address in Malta as JSON. A private address, so never in the code. */
function malta() {
  if (!process.env.MALTA_WAREHOUSE) return null;
  try {
    const j = JSON.parse(process.env.MALTA_WAREHOUSE);
    const m = Object.fromEntries(['recipient', 'line1', 'line2', 'city', 'region', 'postal_code', 'phone'].map((k) => [k, String(j[k] ?? '').trim()]));
    if (m.recipient && m.line1 && m.city) return m;
  } catch { /* reported below */ }
  console.warn('[warehouses] MALTA_WAREHOUSE needs JSON with recipient, line1 and city');
  return null;
}

/** Same parcel destination, whatever the source and however it is spaced. */
const place = (c) => ['country', 'recipient', 'line1', 'line2', 'city', 'region', 'postal_code', 'phone'].map((k) => String(c[k] || '').replace(/\s+/g, '').toLowerCase()).join('|');

/**
 * Every warehouse once. When the server settings hold the NSS address too, the two become the NSS entry; `aliases` keeps
 * the merged key working, so a warehouse already opened or chosen under it stays open and stays valid.
 */
async function candidates() {
  const all = await sources(); const nss = all.find((c) => c.key === 'nss'); const own = all.find((c) => c.key === 'config');
  if (!nss || !own || place(nss) !== place(own)) return all;
  return all.filter((c) => c !== own).map((c) => (c === nss ? { ...c, aliases: [own.key] } : c));
}
const keysOf = (c) => [c.key, ...(c.aliases || [])];
const isOpen = (c, on) => keysOf(c).some((k) => on[k] === true);

async function sources() {
  const out = [];
  const w = config.warehouse;
  if (w.name && w.detail_address && w.city) out.push({ key: 'config', source: 'Server settings', name: 'KINAN China', country: 'CN', recipient: w.name, line1: w.detail_address, line2: w.district || '', city: w.city, region: w.state || '', postal_code: w.zip || '', phone: w.mobile || '' });
  const m = malta();
  if (m) out.push({ key: 'malta', source: 'Server settings', name: 'KINAN Malta', country: 'MT', ...m });
  const n = require('./nss').warehouseAddress();
  out.push({ key: 'nss', source: 'NSS', name: 'KINAN China (NSS)', country: 'CN', recipient: n.name, line1: n.detail, line2: n.district, city: n.city, region: n.state, postal_code: n.zip, phone: n.mobile });
  try {
    const pg = require('../publicApi/pg');
    if (pg.enabled()) for (const l of (await pg.q("SELECT id, name, address FROM warehouse_locations WHERE env = 'live' AND active ORDER BY priority, code")).rows) {
      const a = l.address || {};
      out.push({ key: `api:${l.id}`, source: 'API Control Center', name: l.name, country: a.country, recipient: a.recipient, line1: a.line1, line2: a.line2 || '', city: a.city, region: a.region || '', postal_code: a.postal_code || '', phone: a.phone || '' });
    }
  } catch (e) { console.warn('[warehouses] API locations:', e.message); }
  for (const c of settings().custom) out.push({ ...c, source: 'Added here', custom: true });
  return out;
}

async function adminList() {
  const on = settings().enabled; const list = await candidates();
  return { warehouses: list.map((c) => ({ ...c, enabled: isOpen(c, on) })), ...(await nssNetwork(list)) };
}
/**
 * Every warehouse NSS activated on the account. NSS's API gives no street address, so these are a checklist for the admin
 * page, never an address for a parcel: each one becomes usable when its address is added here under the same name.
 */
async function nssNetwork(list) {
  const n = require('./nss');
  try {
    const named = new Set(list.map((c) => c.name.trim().toLowerCase()));
    return { nss_warehouses: (await n.warehouses()).map((w) => ({ ...w, has_address: w.id === n.CN_WAREHOUSE || named.has(w.name.trim().toLowerCase()) })) };
  } catch (e) { console.warn('[warehouses] NSS list:', e.message); return { nss_warehouses: [], nss_error: 'NextSmartShip did not answer. Open this page again in a few minutes.' }; }
}

function store(next) { if (db.settings.get(ID)) db.settings.update(ID, next); else db.settings.insert({ id: ID, ...next }); }
async function setEnabled(key, enabled) {
  const w = (await candidates()).find((c) => keysOf(c).includes(key));
  if (!w) throw httpError(404, 'Warehouse not found');
  const s = settings(); store({ enabled: { ...s.enabled, ...Object.fromEntries(keysOf(w).map((k) => [k, enabled === true])) } });
  return adminList();
}
/** `local_address`: the whole address in the language of the country. Sellers on 1688 and Taobao copy the Chinese one. */
function clean(b) {
  const c = {};
  for (const [k, [max, need]] of Object.entries(FIELDS)) { c[k] = String(b[k] ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim(); if (need && !c[k]) throw httpError(400, `Fill in: ${k}`); if (c[k].length > max) throw httpError(400, `${k}: at most ${max} characters`); }
  c.country = c.country.toUpperCase(); if (!COUNTRY.test(c.country)) throw httpError(400, 'Use the two-letter country code');
  return c;
}
async function add(b = {}) { return addMany([b]); }
/** Several at once, for example a forwarder's whole list. All are checked first: one wrong row saves none. They start closed to customers. */
async function addMany(rows) {
  if (!Array.isArray(rows) || !rows.length) throw httpError(400, 'Add at least one warehouse');
  const s = settings(); if (s.custom.length + rows.length > MAX_CUSTOM) throw httpError(400, `Up to ${MAX_CUSTOM} warehouses`);
  const next = rows.map((r, i) => { try { return clean(r || {}); } catch (e) { throw rows.length > 1 ? httpError(400, `Row ${i + 1}: ${e.message}`) : e; } });
  const seen = new Set((await candidates()).map(place));
  for (const [i, c] of next.entries()) { if (seen.has(place(c))) throw httpError(409, rows.length > 1 ? `Row ${i + 1}: This warehouse is already in the list` : 'This warehouse is already in the list'); seen.add(place(c)); }
  store({ custom: [...settings().custom, ...next.map((c) => ({ key: db.id('cw'), ...c }))] });
  return adminList();
}
/** Correct one added here. Its key stays, so parcels, lines and "open to customers" stay with it. */
async function edit(key, b = {}) {
  const old = settings().custom.find((c) => c.key === key); if (!old) throw httpError(404, 'Warehouse not found');
  const c = clean({ ...old, ...b });
  store({ custom: settings().custom.map((x) => (x.key === key ? { key, ...c } : x)) });
  return adminList();
}
async function remove(key) {
  const s = settings(); if (!s.custom.some((c) => c.key === key)) throw httpError(404, 'Warehouse not found');
  if (db.parcels.peek((p) => p.warehouse_key === key && ['received', 'qc_failed'].includes(p.status)).length) throw httpError(409, 'There are parcels in this warehouse. Send or move them first');
  const enabled = { ...s.enabled }; delete enabled[key];
  store({ custom: s.custom.filter((c) => c.key !== key), enabled });
  return adminList();
}

/** The open warehouses as this person writes them on a parcel: the ID follows the recipient AND stands in the address. */
async function addressesFor(kinanId) {
  const on = settings().enabled;
  if (!Object.values(on).includes(true)) return [];
  return (await candidates()).filter((c) => isOpen(c, on)).map((c) => ({
    name: c.name, country: c.country, recipient: `${c.recipient} (${kinanId})`, line1: `${c.line1} · ID ${kinanId}`, line2: c.line2 || '', city: c.city, region: c.region || '', postal_code: c.postal_code || '', phone: c.phone || '', ...(c.local_address ? { local_address: `${c.local_address} · ID ${kinanId}` } : {}), ...(c.hours ? { hours: c.hours } : {})
  }));
}
/** Every warehouse, open to customers or not, as staff use it (the warehouse page and Kinan Ship). */
const STAFF_NAME = { config: 'Main warehouse', nss: 'NSS warehouse' };
async function staffList() {
  const on = settings().enabled;
  return (await candidates()).filter((c) => c.line1 && c.city).map((c) => ({
    key: c.key, name: STAFF_NAME[c.key] || c.name, country: c.country, recipient: c.recipient, line1: c.line1, line2: c.line2 || '', city: c.city, region: c.region || '', postal_code: c.postal_code || '', phone: c.phone || '', open: isOpen(c, on), ...(c.local_address ? { local_address: c.local_address } : {}), ...(c.hours ? { hours: c.hours } : {}), ...(c.aliases ? { aliases: c.aliases } : {})
  }));
}
/** NSS warehouses whose street address is still to be added: shown to staff so the list is complete, usable for nothing. */
async function withoutAddress() { return (await nssNetwork(await candidates())).nss_warehouses.filter((w) => !w.has_address).map(({ name, country, city }) => ({ name, country, city })); }
/** The warehouse a scan names, as { key, name }; null when none was chosen. */
async function pick(key) {
  if (!String(key || '').trim()) return null;
  const w = (await staffList()).find((x) => keysOf(x).includes(String(key)));
  if (!w) throw httpError(400, 'Choose a warehouse from the list');
  return { key: w.key, name: w.name };
}
/** Kinan Ship's list: staff get every warehouse, a customer the open ones with their Kinan ID, a visitor none. */
async function forShip(user) {
  if (!user) return [];
  if (user.owner || user.role === 'admin') return staffList();
  const id = require('./identity').ensure(user)?.kinan_id;
  return id ? addressesFor(id) : [];
}
/** One address as lines of text. */
const lines = (a) => [a.local_address, a.recipient, a.line1, a.line2, [a.city, a.region, a.postal_code].filter(Boolean).join(', '), a.country, a.phone].filter(Boolean);

module.exports = { adminList, withoutAddress, setEnabled, add, addMany, edit, remove, addressesFor, staffList, pick, forShip, lines };
