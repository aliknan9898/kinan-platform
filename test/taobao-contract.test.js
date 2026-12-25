// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Requests and responses in the shapes published at open.taobao.global/doc/api.htm (read 2026-12-25). No network. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tbc-'));
Object.assign(process.env, {
  TAOBAO_APP_KEY: 'k', TAOBAO_APP_SECRET: 's', TAOBAO_API_URL: 'https://taobao.mock/rest',
  WAREHOUSE_NAME: 'WH', WAREHOUSE_MOBILE: '13800000000', WAREHOUSE_STATE: '浙江省', WAREHOUSE_CITY: '杭州市', WAREHOUSE_DISTRICT: '余杭区', WAREHOUSE_DETAIL: '文一西路1号', WAREHOUSE_ZIP: '310000'
});

const calls = []; const answers = {};
global.fetch = async (url, opts) => {
  const u = new URL(url);
  assert.strictEqual(u.hostname, 'taobao.mock', 'no real network calls');
  const api = u.pathname.replace('/rest', '');
  const params = Object.fromEntries(new URLSearchParams(opts.body));
  calls.push({ api, params });
  return { status: 200, text: async () => (typeof answers[api] === 'function' ? answers[api](params) : answers[api]) };
};
const last = (api) => calls.filter((c) => c.api === api).at(-1).params;

const db = require('../src/db');
const { parseJson } = require('../src/taobao/client');
const { productRef } = require('../src/taobao/link');
const catalog = require('../src/services/catalog/catalog');
const orders = require('../src/services/orders/orders');

const BIG = '600068435000185143'; // above Number.MAX_SAFE_INTEGER
const LINK = 'https://item.taobao.com/item.htm?ft=t&id=1002532732865';
const SHORT = '【淘宝】 https://e.tb.cn/h.abc?tk=xyz HU006 「shoe」';
const seller = db.sellers.insert({ user_id: 'u1', shop_name: 'S', status: 'active', taobao: { access_token: 'AT', refresh_token: 'r', expires_at: Date.now() + 90 * 86400e3, refresh_expires_at: Date.now() + 200 * 86400e3 } });
const ITEM = '/traffic/item/get'; const CHECK = '/batch/src/products/check';
const detail = () => '{"code":"0","biz_error_code":"null","data":{"mi_id":"0000ABC","title":"Shoe","description":"null","pic_urls":["https://img.alicdn.com/a.jpg"],"sku_list":[{"sku_id":5033625983283,"price":27900,"promotion_price":17900,"quantity":5},{"sku_id":5033625983284,"price":27900,"quantity":5}]}}';
const check = () => `{"code":"0","success":true,"data":{"mpProducts":[{"mpId":${BIG},"skuDTOList":[{"skuId":5033625983283,"mpSkuId":4683815098027}]}]}}`;
function order(purchaseIds) {
  return db.orders.insert({ status: 'procuring', buyer_id: 'b1', currency: 'gbp', total: 1, timeline: [], payment: { provider: 'wallet' },
    lines: [{ line_no: '1', listing_id: 'l1', seller_id: seller.id, mp_id: BIG, mp_sku_id: '4683815098027', title: 'Shoe', qty: 3, price: 10, cost_cny: 19.9 }],
    sub_orders: purchaseIds ? [{ seller_id: seller.id, outer_purchase_id: 'KN1', purchase_ids: purchaseIds, status: 'WAIT_BUYER_P', logistics: [] }] : [] });
}

test('long IDs keep every digit; text and short numbers are left alone', () => {
  const r = parseJson(`{"a":${BIG},"b":[${BIG}],"c":27900,"d":"x: ${BIG}, \\"${BIG}\\"","e":1234567890123456.5}`);
  assert.strictEqual(r.a, BIG);
  assert.deepStrictEqual(r.b, [BIG]);
  assert.strictEqual(r.c, 27900);
  assert.strictEqual(r.d, `x: ${BIG}, "${BIG}"`);
  assert.strictEqual(typeof r.e, 'number');
});

test('a product is named by its pasted link or Tao password, never by item_id', () => {
  assert.deepStrictEqual(productRef(LINK), { item_url: LINK });
  assert.deepStrictEqual(productRef(SHORT), { tao_password: SHORT });
  assert.strictEqual(productRef('1002532732865'), null);
});

test('import reads the display API and takes the IDs to buy from the batch check', async () => {
  answers[ITEM] = detail; answers[CHECK] = check;
  const l = await catalog.publish(seller, { link: LINK, prices: { 4683815098027: 50 } });
  assert.strictEqual(last(ITEM).item_url, LINK);
  assert.strictEqual(last(ITEM).item_resource, 'taobao');
  assert.ok(!('item_id' in last(ITEM)));
  assert.deepStrictEqual(JSON.parse(last(CHECK).param), [{ miId: '0000ABC' }]);
  assert.ok(!calls.some((c) => c.api === '/product/get'), '/product/get is for batch ordering only');
  assert.strictEqual(l.mp_id, BIG);
  assert.deepStrictEqual(l.skus.map((x) => [x.mp_sku_id, x.cost_cny]), [['4683815098027', 179]], 'an option the platform cannot sell is left out');
  assert.strictEqual(l.description, '');
  assert.deepStrictEqual(l.taobao_ref, { item_url: LINK });
  await catalog.resync(l.id);
  assert.strictEqual(last(ITEM).item_url, LINK);
});

test('a product the platform does not sell is refused with a clear reason', async () => {
  answers[ITEM] = detail; answers[CHECK] = () => '{"code":"0","data":{"mpProducts":[],"noMpReasonList":[{"reason":"不是供销平台签约商品"}]}}';
  await assert.rejects(() => catalog.preview(seller, LINK), (e) => e.status === 422 && /Distribution Platform/.test(e.message));
});

test('older products without a saved link are not taken off sale when Taobao refuses a hand-built link', async () => {
  answers[ITEM] = () => '{"code":"0","biz_error_code":"E1","biz_error_msg":"未查到淘宝商品"}';
  const l = db.listings.insert({ seller_id: seller.id, taobao_item_id: '1', status: 'active', skus: [] });
  const out = await catalog.resync(l.id);
  assert.strictEqual(out.status, 'active');
  assert.ok(out.sync_error);
});

test('a refused token is renewed once and the call repeated; if it cannot be renewed the account shows as disconnected', async () => {
  const ta = require('../src/taobao/sellerAuth');
  const s = db.sellers.insert({ user_id: 'u9', shop_name: 'R', status: 'active', taobao: { access_token: 'OLD', refresh_token: 'RT', expires_at: Date.now() + 20 * 86400e3, refresh_expires_at: Date.now() + 50 * 86400e3 } });
  const refuse = (good) => (p) => (p.access_token === 'NEW' ? good() : '{"code":"IllegalAccessToken","type":"ISV","message":"The specified access token is invalid or expired"}');
  answers[ITEM] = refuse(detail); answers[CHECK] = refuse(check);
  answers['/auth/token/refresh'] = () => '{"code":"0","access_token":"NEW","refresh_token":"RT2","expires_in":2592000,"refresh_expires_in":5184000}';
  assert.strictEqual((await catalog.preview(s, LINK)).mp_id, BIG);
  assert.strictEqual(calls.filter((c) => c.api === '/auth/token/refresh').length, 1);
  assert.strictEqual(ta.status(db.sellers.get(s.id)).connected, true);

  db.sellers.update(s.id, { taobao: { ...db.sellers.get(s.id).taobao, access_token: 'DEAD' } });
  answers['/auth/token/refresh'] = () => '{"code":"IllegalRefreshToken","type":"ISV","message":"The specified refresh token is invalid or expired"}';
  await assert.rejects(() => catalog.preview(db.sellers.get(s.id), LINK));
  assert.strictEqual(ta.status(db.sellers.get(s.id)).connected, false);
  await assert.rejects(() => ta.tokenFor(s.id), /reconnect/);
});

test('create → query → pay → cancel use the documented fields', async () => {
  answers['/purchase/order/create'] = () => '{"code":"0","success":true,"data":{"success":"true","order_list":[{"purchase_id":200000017003},{"purchase_id":200000017005}]}}';
  answers['/purchase/orders/query'] = () => '{"code":"0","success":true,"data":{"purchase_orders":[{"purchase_id":200000017003,"status":"WAIT_BUYER_P","purchase_amount":"3300","next_close_time_without_payment":"1609224802000","sub_purchase_orders":[]},{"purchase_id":200000017005,"status":"WAIT_BUYER_P","purchase_amount":"2700","next_close_time_without_payment":"null","sub_purchase_orders":[]}]}}';
  answers['/purchase/order/batch/pay'] = () => '{"code":"0","success":true,"data":{"will_pay_purchase_order_ids":[200000017005],"pay_failed_results":[{"gspOrderId":200000017003,"errorCode":"INSUFFICIENT_BALANCE_FOR_PAYMENT"}],"pay_failure_purchase_order_ids":[]}}';
  answers['/purchase/order/asyn/cancel'] = () => '{"code":"0","success":true}';
  const o = order();
  await orders.procure(o.id);

  const c = last('/purchase/order/create');
  assert.ok(!('purchase_request_param' in c), 'fields are flat');
  assert.strictEqual(c.purchase_amount, '5970', '3 × ¥19.90 in fen');
  const to = JSON.parse(c.receiver);
  assert.strictEqual(to.address, '文一西路1号');
  assert.strictEqual(to.mobile_phone, '13800000000');
  assert.strictEqual(JSON.parse(c.order_line_list)[0].itemId, BIG);

  const sub = db.orders.get(o.id).sub_orders[0];
  assert.deepStrictEqual(sub.purchase_ids, ['200000017003', '200000017005'], 'every split order is kept');
  assert.strictEqual(last('/purchase/orders/query').outer_purchase_id, sub.outer_purchase_id);
  assert.strictEqual(sub.total_cny, 60);
  assert.strictEqual(sub.pay_deadline, 1609224802000);

  const paid = await orders.paySub(o.id, sub.outer_purchase_id);
  assert.strictEqual(last('/purchase/order/batch/pay').purchaseOrderIdList, '[200000017003,200000017005]');
  assert.deepStrictEqual(paid, { submitted: ['200000017005'], failed: ['200000017003'] });
  assert.match(db.orders.get(o.id).sub_orders[0].error, /INSUFFICIENT_BALANCE/);

  await orders.cancelOrder(o.id, 'admin');
  assert.strictEqual(last('/purchase/order/asyn/cancel').purchase_id, '200000017005');
  assert.ok(last('/purchase/order/asyn/cancel').cancel_reason);
});

test('payment goes out at most 10 orders at a time', async () => {
  answers['/purchase/order/batch/pay'] = (p) => JSON.stringify({ code: '0', data: { will_pay_purchase_order_ids: JSON.parse(p.purchaseOrderIdList) } });
  const o = order(Array.from({ length: 12 }, (_, i) => String(300000000 + i)));
  const before = calls.length;
  const r = await orders.paySub(o.id, 'KN1');
  assert.strictEqual(r.submitted.length, 12);
  assert.deepStrictEqual(calls.slice(before).filter((c) => /pay/.test(c.api)).map((c) => JSON.parse(c.params.purchaseOrderIdList).length), [10, 2]);
});
