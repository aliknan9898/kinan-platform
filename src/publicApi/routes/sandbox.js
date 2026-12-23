// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Test controls: make things happen that a supplier, warehouse or carrier would do. Sandbox keys only. */
'use strict';
const f = require('./fields'); const { fail } = require('../errors');
const only = (run) => (x) => { if (x.ctx.env !== 'sandbox') throw fail(403, 'SANDBOX_ONLY', 'Sandbox keys only'); return run(x); };
module.exports = [
  { method: 'POST', path: '/sandbox/parcels/:parcel_id/arrive', scope: 'warehouse:write', summary: 'A parcel arrives', body: f.obj({ ...f.size, problem: f.str(300) }), ok: [200, 'Parcel'], run: only(({ ctx, params, body }) => { const sandbox = require('../providers/warehouse/sandbox'); return require('../services/warehouse').arrive(params.parcel_id, { ...body, photos: body.problem ? undefined : [{ kind: 'label', url: sandbox.photo(2) }].filter((p) => p.url.startsWith('https:')) }, ctx); }) },
  { method: 'POST', path: '/sandbox/shipments/:shipment_id/advance', scope: 'shipping:create', summary: 'A shipment moves one step', description: 'label_created → in_transit → out_for_delivery → delivered; or `{"to": "exception"}`.', body: f.obj({ to: { type: 'string', enum: ['exception'] } }), ok: [200, 'Shipment'], run: only(({ ctx, params, body }) => require('../services/shipping').advance(ctx, params.shipment_id, body, `sandbox:${ctx.key.id}`)) },
  { method: 'POST', path: '/sandbox/products/:product_id/change', scope: 'products:import', summary: 'The supplier changes price or stock', body: f.obj({ cost_change_pct: { type: 'number', minimum: -90, maximum: 500, example: 10 }, stock: f.int(0, 100000) }), ok: [202, 'Job'], run: only(({ ctx, params, body }) => require('../services/products').sandboxChange(ctx, params.product_id, body)) },
  { method: 'POST', path: '/sandbox/wallet/topup', scope: 'wallet:read', summary: 'Add test money', body: f.obj({ amount_minor: f.int(1, 10000000, { example: 50000 }) }, ['amount_minor']), ok: [201, 'WalletTransaction'], run: only(({ ctx, body }) => require('../pg').tx((c) => require('../services/wallet').book(c, { partner_id: ctx.partner.id, env: 'sandbox', type: 'topup', amount_minor: body.amount_minor, reference: require('../crypto').id('test'), description: 'Test money' })).then((r) => r.entry)) }
];
