// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* First-run data. Safe to run again: existing rows are left as they are, so changes made in the panel survive. */
'use strict';
const pg = require('./pg');
const { config } = require('../config');
const { id } = require('./crypto');
const providers = require('./providers/shipping/registry');

const WAREHOUSES = [
  { code: 'TEST-CN', name: 'Test warehouse China', address: { recipient: 'KINAN Test Warehouse', line1: 'Example Road 1', line2: null, city: 'Shenzhen', region: 'Guangdong', postal_code: '518000', country: 'CN', phone: '+86 000 0000 0000' }, priority: 10 },
  { code: 'TEST-DE', name: 'Test warehouse Germany', address: { recipient: 'KINAN Test Warehouse', line1: 'Beispielstraße 1', line2: null, city: 'Berlin', region: null, postal_code: '10115', country: 'DE', phone: '+49 000 0000000' }, priority: 20 }
];
/** Providers and test warehouses every installation needs. Live carriers are added switched off. */
async function base() {
  for (const a of providers.list()) await pg.q('INSERT INTO shipping_providers (id, name, adapter, env, enabled, priority) VALUES ($1,$2,$1,$3,$4,$5) ON CONFLICT (id) DO NOTHING', [a.id, a.name, a.live ? 'live' : 'sandbox', !a.live, a.live ? 100 : 10]);
  for (const w of WAREHOUSES) await pg.q(`INSERT INTO warehouse_locations (id, code, name, provider, env, address, priority) VALUES ($1,$2,$3,'sandbox','sandbox',$4,$5) ON CONFLICT (code) DO NOTHING`, [id('whl'), w.code, w.name, JSON.stringify(w.address), w.priority]);
  // The warehouse address the shop already uses (WAREHOUSE_*) becomes the first production warehouse
  const w = config.warehouse;
  if (w.name && w.city && w.detail_address) await pg.q(`INSERT INTO warehouse_locations (id, code, name, provider, env, address, priority) VALUES ($1,'CN-MAIN','China warehouse','manual','live',$2,10) ON CONFLICT (code) DO NOTHING`, [id('whl'), JSON.stringify({ recipient: w.name, line1: w.detail_address, line2: w.district || null, city: w.city, region: w.state || null, postal_code: w.zip || null, country: 'CN', phone: w.mobile || null })]);
}
/** A demo partner with a sandbox key and test money. Returns the key once; null when the demo partner already exists. */
async function demo() {
  await base();
  if (await pg.one(`SELECT 1 FROM api_partners WHERE name = 'Demo Partner' AND status <> 'deleted'`)) return null;
  const keys = require('./services/keys'); const wallet = require('./services/wallet');
  const p = await keys.createPartner({ name: 'Demo Partner', contact_email: 'demo@example.com', country: 'DE', notes: 'Created by the seed script' });
  const k = await keys.createKey(p.id, { environment: 'sandbox', label: 'Demo key' });
  await wallet.adminEntry(p.id, { environment: 'sandbox', type: 'topup', amount_minor: 100000, reference: 'demo-start', description: 'Test money' }, 'seed');
  return { partner: p, api_key: k.api_key, api_secret: k.api_secret, key_id: k.id };
}
module.exports = { base, demo };
