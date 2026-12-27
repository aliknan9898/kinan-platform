'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTaobaoProcurement } = require('../src/services/hiobuyTaobao');

const selected = {
  receiver: { name: 'Test warehouse', mobile: '000000', province: 'Zhejiang', city: 'Hangzhou', address: 'Fixture street' },
  id: 'taobao-catalog-id', sku: 'catalog-sku', quantity: 2
};
const money = { currency: 'CNY', amount: 1200 };

function fixture(walletMoney = money) {
  const calls = [];
  const client = createTaobaoProcurement(async (path, request) => {
    calls.push({ path, ...request });
    switch (path) {
      case '/v1/orders/preview':
        return { success: true, sellers: [{ lines: [{ offer_id: 'resolved-id', spec_id: 'resolved-sku', quantity: 2 }] }],
          total: { payment: money } };
      case '/v1/orders/create':
        return { success: true, order_list: [{ order_id: 'order-1' }] };
      case '/v1/orders/detail':
        return { order_id: 'order-1', status: 'wait_payment', amounts: { total: walletMoney } };
      case '/v1/orders/pay':
        return { success: false, pending: true };
      default:
        assert.fail('Unexpected endpoint');
    }
  });
  return { client, calls };
}

test('Taobao uses the resolved SKU, explicit approval and a stable payment key', async () => {
  const { client, calls } = fixture();
  const quote = await client.preview(selected);
  assert.equal(quote.amountFen, 1200);
  assert.deepEqual(calls[0].body.lines, [{ id: selected.id, spec_id: selected.sku, quantity: 2 }]);
  assert.deepEqual(await client.create(quote, 'pilot-1', 1200), [{ order_id: 'order-1' }]);
  assert.deepEqual(calls[1].body.lines, [{ id: 'resolved-id', spec_id: 'resolved-sku', quantity: 2 }]);
  assert.equal(calls[1].body.external_order_id, 'pilot-1');
  const approval = { orderId: 'order-1', paymentKey: 'pilot-pay-1', approvedAmountFen: 1200 };
  assert.deepEqual(await client.pay(approval), { status: 'pending' });
  assert.equal(calls[3].headers['Idempotency-Key'], approval.paymentKey);
  assert.ok(calls.every(call => call.body.channel === 'taobao'));
});

test('Taobao refuses changed amounts before sending a payment', async () => {
  const { client, calls } = fixture({ ...money, amount: 1500 });
  const quote = await client.preview(selected);
  await assert.rejects(client.create(quote, 'pilot-1', 1), /must be approved/);
  await assert.rejects(client.pay({ orderId: 'order-1', paymentKey: 'pay-1', approvedAmountFen: 1200 }), /approved amount/);
  assert.deepEqual(calls.map(call => call.path), ['/v1/orders/preview', '/v1/orders/detail']);
});

test('Taobao refuses incomplete previews and never submits a mutation', async () => {
  const client = createTaobaoProcurement(async path => {
    assert.equal(path, '/v1/orders/preview');
    return { success: true, sellers: [] };
  });
  await assert.rejects(client.preview(selected), /complete purchase preview/);
});
