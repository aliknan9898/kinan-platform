'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../public/warehouse.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const filterRows = vm.runInNewContext(script + '\nfilterRows', {
  fetch: () => new Promise(() => {}),
  navigator: {},
  KinanUI: { watchTables() {} },
  document: { addEventListener() {}, getElementById: () => null } // the account menu closes on outside clicks
});

test('warehouse search matches multiple terms across tracking, product and shelf', () => {
  const mug = { tracking: 'SF123', item: 'White Mug', location: 'A-01', status: 'received' };
  const lamp = { tracking: 'SF456', item: 'Desk lamp', location: 'A-01', status: 'qc_failed' };
  assert.deepEqual(Array.from(filterRows([mug, lamp], '', ' MUG a-01 ')), [mug]);
  assert.deepEqual(Array.from(filterRows([mug, lamp], 'qc_failed', 'sf a-01')), [lamp]);
});

test('warehouse exceptions and stored orders can be selected independently', () => {
  const parcel = { status: 'qc_failed', unmatched: true };
  const held = { status: 'ready_to_ship', hold: true, destination: 'Valletta, Malta' };
  const shipment = { status: 'in_transit', destination: { city: 'Valletta', country: 'Malta' } };
  assert.deepEqual(Array.from(filterRows([parcel, held], 'unmatched', '')), [parcel]);
  assert.deepEqual(Array.from(filterRows([held, shipment], 'hold', 'malta')), [held]);
  assert.deepEqual(Array.from(filterRows([held, shipment], 'in_transit', 'valletta malta')), [shipment]);
});
