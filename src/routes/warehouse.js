// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Warehouse: receiving, assigning, shipping, labels and quality photos. */
const db = require('../db');
const warehouse = require('../services/shipping/warehouse');
const couriers = require('../services/shipping/couriers');
const { httpError } = require('../auth');
const { r, WH } = require('../http/router');
const { readJson, sendImage } = require('../http/respond');

r('GET', '/api/warehouse/overview', WH, async () => ({ ...warehouse.inventory(), ...warehouse.lists() }));
r('GET', '/api/warehouse/customers/:id', WH, async ({ params }) => require('../services/accounts/identity').whoIs(params.id));
r('POST', '/api/warehouse/receive', WH, async ({ req, user }) => { const b = await readJson(req); return warehouse.receive(b, user, await require('../services/shipping/customerWarehouses').pick(b.warehouse)); });
r('GET', '/api/warehouse/addresses', WH, async () => { const c = require('../services/shipping/customerWarehouses'); return { warehouses: await c.staffList(), pending: await c.withoutAddress() }; });
r('POST', '/api/warehouse/parcels/:id/assign', WH, async ({ req, params }) => warehouse.assign(params.id, (await readJson(req)).order_id));
r('POST', '/api/warehouse/storage/combine', WH, async ({ req, user }) => warehouse.combine(await readJson(req), user));
r('POST', '/api/warehouse/storage/:id/sent', WH, async ({ req, params, user }) => warehouse.sendStored(params.id, await readJson(req), user));
// A stored parcel sent with Kinan Ship (services/shipping/storedShip.js); its label is in routes/ship.js
r('POST', '/api/warehouse/storage/:id/measure', WH, async ({ req, params, user }) => { const p = require('../services/shipping/storedShip').measure(params.id, await readJson(req), user); return { id: p.id, weight_g: p.weight_g, length_cm: p.length_cm, width_cm: p.width_cm, height_cm: p.height_cm }; });
r('POST', '/api/warehouse/storage/:id/handover', WH, async ({ params, user }) => ({ id: require('../services/shipping/storedShip').handOver(params.id, user).id }));
r('POST', '/api/warehouse/orders/:id/ship', WH, async ({ req, params, user }) => warehouse.ship(params.id, await readJson(req), user));
r('GET', '/api/warehouse/couriers', WH, async () => couriers.status());
r('POST', '/api/warehouse/orders/:id/rates', WH, async ({ req, params }) => {
  const o = db.orders.get(params.id); if (!o) throw httpError(404, 'Order not found');
  return couriers.rates(o, await readJson(req));
});
r('POST', '/api/warehouse/orders/:id/label', WH, async ({ req, params, user }) => {
  const b = await readJson(req);
  const [o] = warehouse.shippingGroup(params.id, b.with);
  const out = await couriers.label(o, b, b);
  const s = warehouse.ship(o.id, { carrier: out.carrier, tracking: out.tracking, weight_g: b.weight_g, cost: out.cost, label: out.label, with: b.with }, user);
  return { ...s, label: s.label ? { type: s.label.type } : null };
});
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
