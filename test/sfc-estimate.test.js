'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { estimate, stockBySku } = require('../src/services/shipping/carriers/sfcEstimate');
const card = { date: 'fixture', routes: [{ country: 'XX', code: 'DEMO', volume: 'YES',
  rates: { 120: 900 }, capUsdCents: 800, eurCentsPerHs: 20, vatPercent: 10 }],
  fees: { first: 70, extra: 30, cbmDay: 80, minimumMinutes: 15, hour: 1200,
    insuranceBps: 50, label: 7, pallet: 90, carton: 40, wrap: 18 } };
const input = { country: 'XX', code: 'DEMO', units: 2, actualGrams: 110, volumeGrams: 120,
  declaredUsdCents: 800, hsCodeCount: 2, vatBaseFen: 400 };
test('separate currencies and cost lines', () => {
  const q = estimate(card, { ...input, serviceMinutes: 3, annualInsuredValueFen: 2000,
    lot: { ageDays: 12, freeDays: 10, cubicCm: 500000 }, cartons: 1, labels: 2, wrapPieces: 1 });
  assert.equal(q.subtotalFen, 1502);
  assert.equal(q.surchargeEurCents, 40);
  assert.equal(q.linesFen.storage, 80);
});
test('reject unsupported or incomplete quotes', () => {
  for (const change of [{ actualGrams: 121 }, { country: 'XY' }, { units: -1 }, { volumeGrams: null },
    { declaredUsdCents: 801 }, { hsCodeCount: 0 }, { vatBaseFen: undefined },
    { lot: { ageDays: 181, freeDays: 0, cubicCm: 1 } }]) {
    assert.throws(() => estimate(card, { ...input, ...change }));
  }
});
test('stock excludes held and pending units', async () => {
  const auth = { customerId: 'demo', appToken: 'mock', appKey: 'mock' };
  const client = { getStockBySKU({ HeaderRequest, sku }) {
    assert.deepEqual(HeaderRequest, { ...auth, langId: 2 });
    return { ask: 'Success', data: { sku, stock: 7, stockOnHold: 3, putawayQuantity: 2 } };
  } };
  assert.equal((await stockBySku(client, auth, 'SKU', 1)).available, 7);
  await assert.rejects(stockBySku({ getStockBySKU: () => ({ ask: 'Error' }) }, auth, 'SKU', 1));
});
