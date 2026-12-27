'use strict';

const { httpError } = require('../auth');

function identifier(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_:-]{1,128}$/.test(value);
}

function amount(money) {
  if (money?.currency !== 'CNY' || !Number.isSafeInteger(money.amount) || money.amount <= 0) {
    throw httpError(502, 'Missing Taobao payable amount');
  }
  return money.amount;
}

// The pilot supplies an in-process fixture transport. No production transport
// or customer checkout route is registered.
function createTaobaoProcurement(request) {
  const post = (action, body, key) => request('/v1/orders/' + action, {
    method: 'POST',
    headers: key ? { 'Idempotency-Key': key } : {},
    body: { channel: 'taobao', ...body }
  });

  async function preview({ receiver, id, sku, quantity }) {
    const fields = ['name', 'mobile', 'province', 'city', 'address'];
    if (!fields.every(field => typeof receiver?.[field] === 'string' && receiver[field].trim()) ||
        !identifier(id) || !identifier(sku) || !Number.isSafeInteger(quantity) || quantity < 1) {
      throw httpError(400, 'Invalid Taobao purchase selection');
    }
    const warehouse = Object.fromEntries(fields.map(field => [field, receiver[field].trim()]));
    const result = await post('preview', {
      receiver: warehouse, lines: [{ id, spec_id: sku, quantity }]
    });
    const line = result?.sellers?.[0]?.lines?.[0];
    if (result?.success !== true || result.sellers?.length !== 1 ||
        result.sellers[0].lines?.length !== 1 || line?.quantity !== quantity ||
        !identifier(line.offer_id) || !identifier(line.spec_id)) {
      throw httpError(502, 'Taobao did not return a complete purchase preview');
    }
    return {
      receiver: warehouse,
      lines: [{ id: line.offer_id, spec_id: line.spec_id, quantity }],
      amountFen: amount(result.total?.payment)
    };
  }

  async function create(quote, reference, approvedAmountFen) {
    if (!identifier(reference) || !Number.isSafeInteger(approvedAmountFen) ||
        approvedAmountFen <= 0 || approvedAmountFen !== quote?.amountFen) {
      throw httpError(409, 'Taobao preview must be approved before order creation');
    }
    const result = await post('create', {
      receiver: quote.receiver, lines: quote.lines, external_order_id: reference
    });
    const orders = result?.order_list?.length ? result.order_list : [{ order_id: result?.order_id }];
    if (result?.success !== true || result.failed_offers?.length || !orders.every(order => identifier(order?.order_id))) {
      throw httpError(502, 'Taobao order creation requires reconciliation');
    }
    return orders;
  }

  async function detail(orderId) {
    if (!identifier(orderId)) throw httpError(400, 'Invalid Taobao order ID');
    const order = await post('detail', { order_id: orderId });
    if (order?.order_id !== orderId || order?.success === false) {
      throw httpError(502, 'Unexpected Taobao order detail');
    }
    return order;
  }

  async function pay({ orderId, paymentKey, approvedAmountFen }) {
    if (!identifier(paymentKey) || !Number.isSafeInteger(approvedAmountFen) || approvedAmountFen <= 0) {
      throw httpError(400, 'Invalid Taobao payment approval');
    }
    const current = await detail(orderId);
    if (current.status !== 'wait_payment' || amount(current.amounts?.total) !== approvedAmountFen) {
      throw httpError(409, 'Taobao order is no longer payable at the approved amount');
    }
    // A transport error is an uncertain outcome. The caller must reconcile
    // using detail or the original payment key, never a new debit attempt.
    const result = await post('pay', { order_id: orderId }, paymentKey);
    return {
      status: result?.pending === true || result?.payment_status === 'pending' ? 'pending'
        : result?.payment_status === 'failed' ? 'failed'
        : result?.success === true && result?.payment_status === 'success' ? 'confirmed' : 'unknown'
    };
  }

  return { preview, create, detail, pay };
}

module.exports = { createTaobaoProcurement };
