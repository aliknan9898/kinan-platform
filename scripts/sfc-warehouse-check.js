'use strict';
/**
 * Read-only check of the SFC warehouse account: lists its warehouses and, for each, the add-on services with their IDs.
 *
 *   node scripts/sfc-warehouse-check.js
 *
 * Needs SFC_WMS_URL (https), SFC_WMS_CUSTOMER_ID, SFC_WMS_APP_TOKEN and SFC_WMS_APP_KEY. Creates nothing and prints no
 * credentials. Exit code 0 = the account answered with at least one warehouse, 1 = not.
 */
const sfc = require('../src/services/shipping/carriers/sfcWarehouse');

async function run({ env = process.env, send = fetch, print = console.log } = {}) {
  const io = { env, send };
  let list;
  try { list = await sfc.warehouses(io); } catch (e) { print(e.message); return 1; }
  if (!list.length) { print('No warehouse on this account: ask SFC to activate the service.'); return 1; }
  for (const w of list) {
    print(`Warehouse ${w.id}: ${w.name}`);
    try { for (const s of await sfc.services(w.id, io)) print(`  service ${s.id}: ${s.name || s.name_cn}${s.requirements ? ` (${s.requirements})` : ''}`); } catch (e) { print(`  services: ${e.message}`); }
  }
  return 0;
}
module.exports = { run };
if (require.main === module) run().then((code) => { process.exitCode = code; });
