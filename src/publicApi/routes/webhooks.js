// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const S = () => require('../services/webhooks'); const f = require('./fields'); const { EVENTS } = require('../services/configs');
const m = { scope: 'webhooks:manage' };
module.exports = [
  { ...m, method: 'POST', path: '/webhooks', signed: true, summary: 'Add a webhook', description: 'A public https:// address and the events you want (default: all). The signing secret is shown once. Then verify it. At most 5.', body: f.obj({ url: f.str(500, { format: 'uri', example: 'https://shop.example.com/kinan/webhook' }), events: f.list({ type: 'string', enum: EVENTS }, 1, EVENTS.length) }, ['url']), ok: [201, 'Webhook'], run: ({ ctx, body }) => S().create(ctx, body) },
  { ...m, method: 'GET', path: '/webhooks', summary: 'List webhooks', ok: [200, 'WebhookList'], run: ({ ctx }) => S().list(ctx) },
  { ...m, method: 'POST', path: '/webhooks/:webhook_id/verify', signed: true, summary: 'Verify a webhook', description: 'We send `endpoint.verification` with `data.challenge`; answer 2xx with `{"challenge": "<same value>"}`.', body: f.obj({}), ok: [200, 'Webhook'], run: ({ ctx, params }) => S().verify(ctx, params.webhook_id) },
  { ...m, method: 'DELETE', path: '/webhooks/:webhook_id', signed: true, summary: 'Delete a webhook', ok: [200, 'Webhook'], run: ({ ctx, params }) => S().remove(ctx, params.webhook_id) },
  { ...m, method: 'GET', path: '/webhooks/:webhook_id/deliveries', summary: 'List deliveries', query: [f.q('state', { type: 'string', enum: ['pending', 'delivered', 'dead'] }), f.limit], ok: [200, 'DeliveryList'], run: ({ ctx, params, query }) => S().deliveries(ctx, params.webhook_id, query) },
  { ...m, method: 'POST', path: '/webhooks/:webhook_id/replay', signed: true, summary: 'Send an event again', body: f.obj({ event_id: f.id('evt') }, ['event_id']), ok: [200, 'Replay'], run: ({ ctx, params, body }) => S().replay(ctx, params.webhook_id, body) }
];
