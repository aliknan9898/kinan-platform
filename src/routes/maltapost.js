// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** MaltaPost: postage and work orders for parcels posted from Malta (paid on MaltaPost's website). Admin and warehouse. */
const db = require('../db');
const { httpError } = require('../auth');
const { r, ADMIN, WH } = require('../http/router');
const { readJson } = require('../http/respond');
const malta = require('../services/shipping/maltapost');

for (const [base, roles] of [['/api/admin/maltapost', ADMIN], ['/api/warehouse/maltapost', WH]]) {
  r('GET', base, roles, async () => malta.view());
  r('GET', `${base}/lockers`, roles, async () => malta.lockers());
  r('POST', `${base}/rates`, roles, async ({ req }) => malta.rates(await readJson(req)));
  r('POST', `${base}/work-orders`, roles, async ({ req }) => malta.create(await readJson(req)));
}
r('GET', '/api/warehouse/orders/:id/maltapost', WH, async ({ params }) => {
  const o = db.orders.get(params.id); if (!o) throw httpError(404, 'Order not found');
  return malta.fromOrder(o);
});
