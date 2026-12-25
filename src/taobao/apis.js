// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * All API paths and request-parameter names in ONE place.
 * Checked against the public API Reference (open.taobao.global/doc/api.htm) on 2026-12-25.
 * Not yet checked against a live response from Kinan's own account.
 */
module.exports = {
  // System
  TOKEN_CREATE: '/auth/token/create',          // code
  TOKEN_REFRESH: '/auth/token/refresh',        // refresh_token

  // Products. Taobao stopped accepting item_id on 2026-06-30 (announcement 150):
  // send one of item_url | mi_id | tao_password — see productRef() in link.js.
  // Announcement 135 limits /product/get to batch ordering; web display belongs on /traffic/item/get.
  PRODUCT_GET: '/product/get',                 // → supply-platform model (mp_id / mp_skuId)

  // Orders
  ORDER_CREATE: '/purchase/order/create',      // flat fields, purchase_amount in fen
  ORDER_QUERY: '/purchase/orders/query',       // outer_purchase_id, or a time range + page
  ORDER_PAY: '/purchase/order/batch/pay',
  ORDER_PAY_PARAM: 'purchaseOrderIdList',      // Number[]
  ORDER_PAY_MAX: 10,                           // per call
  ORDER_CANCEL: '/purchase/order/asyn/cancel', // purchase_id + cancel_reason, both required
  ORDER_CANCEL_PARAM: 'purchase_id'
};
