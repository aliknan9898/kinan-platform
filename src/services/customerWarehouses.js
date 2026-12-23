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
const FIELDS = { name: [80, 1], country: [2, 1], recipient: [80, 1], line1: [160, 1], line2: [160], city: [80, 1], region: [80], postal_code: [20], phone: [30] };
const settings = () => ({ enabled: {}, custom: [], ...(db.settings.get(ID) || {}) });

async function candidates() {
  const out = [];
  const w = config.warehouse;
  if (w.name && w.detail_address && w.city) out.push({ key: 'config', source: 'Server settings', name: 'KINAN China', country: 'CN', recipient: w.name, line1: w.detail_address, line2: w.district || '', city: w.city, region: w.state || '', postal_code: w.zip || '', phone: w.mobile || '' });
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

async function adminList() { const on = settings().enabled; return { warehouses: (await candidates()).map((c) => ({ ...c, enabled: on[c.key] === true })) }; }

function store(next) { if (db.settings.get(ID)) db.settings.update(ID, next); else db.settings.insert({ id: ID, ...next }); }
async function setEnabled(key, enabled) {
  if (!(await candidates()).some((c) => c.key === key)) throw httpError(404, 'Warehouse not found');
  const s = settings(); store({ enabled: { ...s.enabled, [key]: enabled === true } });
  return adminList();
}
async function add(b = {}) {
  const c = {};
  for (const [k, [max, need]] of Object.entries(FIELDS)) { c[k] = String(b[k] ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim(); if (need && !c[k]) throw httpError(400, `Fill in: ${k}`); if (c[k].length > max) throw httpError(400, `${k}: at most ${max} characters`); }
  c.country = c.country.toUpperCase(); if (!COUNTRY.test(c.country)) throw httpError(400, 'Use the two-letter country code');
  const s = settings(); if (s.custom.length >= 50) throw httpError(400, 'Up to 50 warehouses');
  store({ custom: [...s.custom, { key: db.id('cw'), ...c }] });
  return adminList();
}
async function remove(key) {
  const s = settings(); if (!s.custom.some((c) => c.key === key)) throw httpError(404, 'Warehouse not found');
  const enabled = { ...s.enabled }; delete enabled[key];
  store({ custom: s.custom.filter((c) => c.key !== key), enabled });
  return adminList();
}

/** The open warehouses as this person writes them on a parcel: the ID follows the recipient AND stands in the address. */
async function addressesFor(kinanId) {
  const on = settings().enabled;
  if (!Object.values(on).includes(true)) return [];
  return (await candidates()).filter((c) => on[c.key] === true).map((c) => ({
    name: c.name, country: c.country, recipient: `${c.recipient} (${kinanId})`, line1: `${c.line1} · ID ${kinanId}`, line2: c.line2 || '', city: c.city, region: c.region || '', postal_code: c.postal_code || '', phone: c.phone || ''
  }));
}
/** One address as lines of text. */
const lines = (a) => [a.recipient, a.line1, a.line2, [a.city, a.region, a.postal_code].filter(Boolean).join(', '), a.country, a.phone].filter(Boolean);

module.exports = { adminList, setEnabled, add, remove, addressesFor, lines };
