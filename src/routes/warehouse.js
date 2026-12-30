// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Warehouse: receiving, assigning, shipping, labels and quality photos. */
const db = require('../db');
const warehouse = require('../services/warehouse');
const couriers = require('../services/couriers');
const { httpError } = require('../auth');
const { r, WH } = require('../http/router');
const { readJson, sendImage } = require('../http/respond');

r('GET', '/api/warehouse/overview', WH, async () => ({ ...warehouse.inventory(), ...warehouse.lists() }));
r('GET', '/api/warehouse/customers/:id', WH, async ({ params }) => require('../services/identity').whoIs(params.id));
r('POST', '/api/warehouse/receive', WH, async ({ req, user }) => { const b = await readJson(req); return warehouse.receive(b, user, await require('../services/customerWarehouses').pick(b.warehouse)); });
r('GET', '/api/warehouse/addresses', WH, async () => { const c = require('../services/customerWarehouses'); return { warehouses: await c.staffList(), pending: await c.withoutAddress() }; });
r('POST', '/api/warehouse/parcels/:id/assign', WH, async ({ req, params }) => warehouse.assign(params.id, (await readJson(req)).order_id));
r('POST', '/api/warehouse/storage/combine', WH, async ({ req, user }) => warehouse.combine(await readJson(req), user));
r('POST', '/api/warehouse/storage/:id/sent', WH, async ({ req, params, user }) => warehouse.sendStored(params.id, await readJson(req), user));
// A stored parcel sent with Kinan Ship (services/storedShip.js); its label is in routes/ship.js
r('POST', '/api/warehouse/storage/:id/measure', WH, async ({ req, params, user }) => { const p = require('../services/storedShip').measure(params.id, await readJson(req), user); return { id: p.id, weight_g: p.weight_g, length_cm: p.length_cm, width_cm: p.width_cm, height_cm: p.height_cm }; });
r('POST', '/api/warehouse/storage/:id/handover', WH, async ({ params, user }) => ({ id: require('../services/storedShip').handOver(params.id, user).id }));
// Paid services on stored parcels (services/parcelCare.js)
r('POST', '/api/warehouse/services/:id/photos', WH, async ({ req, params, user }) => require('../services/parcelCare').addPhotos(params.id, (await readJson(req)).images, user));
r('POST', '/api/warehouse/services/:id/combine', WH, async ({ req, params, user }) => require('../services/parcelCare').combine(params.id, await readJson(req), user));
r('GET', '/api/warehouse/services/:id/photos/:n', WH, async ({ params, res }) => sendImage(res, require('../services/parcelCare').staffPhoto(params.id, params.n)));
r('POST', '/api/warehouse/orders/:id/ship', WH, async ({ req, params, user }) => warehouse.ship(params.id, await readJson(req), user));
r('POST', '/api/warehouse/shipments/:id/duties', WH, async ({ req, params, user }) => warehouse.setDutyPayer(params.id, await readJson(req), user));
r('GET', '/api/warehouse/couriers', WH, async () => couriers.status());
r('POST', '/api/warehouse/orders/:id/rates', WH, async ({ req, params }) => {
  const o = db.orders.get(params.id); if (!o) throw httpError(404, 'Order not found');
  return couriers.rates(o, await readJson(req));
});
// Buys at most one label per box, also after a timeout or a restart (services/shopLabels.js)
r('POST', '/api/warehouse/orders/:id/label', WH, async ({ req, params, user }) => {
  const s = await require('../services/shopLabels').buy(params.id, await readJson(req), user);
  return { ...s, label: s.label ? { type: s.label.type } : null };
});
r('POST', '/api/warehouse/orders/:id/label/not-booked', WH, async ({ params, user }) => require('../services/shopLabels').notBooked(params.id, user));
r('GET', '/api/warehouse/shipments/:id/label', WH, async ({ params, res }) => {
  const s = db.shipments.get(params.id); if (!s?.label) throw httpError(404, 'No label for this shipment');
  if (s.label.type === 'url') { res.writeHead(302, { Location: s.label.url }); return res.end(); }
  const pdf = Buffer.from(s.label.data, 'base64');
  res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="label-${s.tracking}.pdf"`, 'Content-Length': pdf.length, 'Cache-Control': 'no-store' });
  res.end(pdf);
});
r('POST', '/api/warehouse/orders/:id/qc-photos', WH, async ({ req, params, user }) => warehouse.addQcPhotos(params.id, (await readJson(req)).images, user));
r('GET', '/api/warehouse/orders/:id/qc/:n', WH, async ({ params, res }) => sendImage(res, warehouse.qcPhoto(db.orders.get(params.id) || {}, params.n)));
r('POST', '/api/warehouse/orders/:id/delivered', WH, async ({ params }) => warehouse.markDelivered(params.id));
