// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Webhooks of the public API on the partner webhook engine: signed, retried for 24 hours with growing pauses, then kept
   as failed so they can be sent again. The engine refuses private addresses and never follows redirects. */
'use strict';
const pg = require('../pg');
const engine = require('../../partner/webhooks');
const configs = require('./configs');
const { invalid, notFound } = require('../errors');

const view = ({ endpoint_id: id, note, secret, ...e }) => ({ webhook_id: id, ...e, ...(secret ? { signing_secret: secret, note: `Copy the signing secret now: it is not shown again. Then call POST /webhooks/${id}/verify.` } : {}) });
const create = async (ctx, b) => view(await engine.createEndpoint(ctx, { url: b.url, events: b.events || configs.EVENTS }, configs.EVENTS));
const list = async (ctx) => ({ data: (await engine.listEndpoints(ctx)).data.filter((e) => e.disabled_reason !== 'deleted').map(view) });
const verify = async (ctx, id) => view(await engine.verifyEndpoint(ctx, id));
const remove = async (ctx, id) => view(await engine.deleteEndpoint(ctx, id));
const deliveries = (ctx, id, q) => engine.listDeliveries(ctx, id, q);
const replay = (ctx, id, b) => engine.replay(ctx, id, b);

// ---------- admin ----------
/** Send one signed sample straight away and report what the partner's server answered. Nothing is queued. */
async function test(id, type) {
  const t = (await configs.get('webhook_templates'))[type]; if (!t) throw invalid('type', configs.EVENTS.join(', '));
  if (!(await pg.one('SELECT 1 FROM api_webhooks WHERE id = $1', [id]))) throw notFound('Webhook');
  return engine.sendTest(id, type, t.sample);
}
/** Queue failed deliveries again: one, one webhook's, or all of an environment. */
async function replayFailed({ delivery_id: id, webhook_id: wid, environment }) {
  if (id !== undefined) { if (!/^\d{1,18}$/.test(String(id))) throw invalid('delivery_id', 'A number'); return { queued: 1, ...(await engine.adminReplay(String(id))) }; }
  const r = await pg.q(`UPDATE partner_webhook_delivery d SET state = 'pending', next_attempt_at = now(), window_started_at = now(), lease_until = NULL, last_error = NULL FROM partner_webhook_endpoint e, api_partners p
    WHERE e.id = d.endpoint_id AND e.state = 'active' AND p.store_id = d.store_id AND d.state = 'dead' AND d.env = $1 ${wid ? 'AND e.id = $2' : ''}`, wid ? [environment === 'production' ? 'live' : 'sandbox', wid] : [environment === 'production' ? 'live' : 'sandbox']);
  return { queued: r.rowCount };
}
async function adminView() {
  const hooks = (await pg.q(`SELECT w.*, p.name AS partner_name, (SELECT count(*)::int FROM api_webhook_deliveries d WHERE d.webhook_id = w.id AND d.state = 'dead') AS failed, (SELECT count(*)::int FROM api_webhook_deliveries d WHERE d.webhook_id = w.id AND d.state = 'pending') AS pending
    FROM api_webhooks w JOIN api_partners p ON p.id = w.partner_id WHERE w.disabled_reason IS DISTINCT FROM 'deleted' ORDER BY w.created_at DESC LIMIT 200`)).rows;
  const failed = (await pg.q(`SELECT d.*, p.name AS partner_name FROM api_webhook_deliveries d JOIN api_partners p ON p.id = d.partner_id WHERE d.state = 'dead' OR (d.state = 'pending' AND d.attempts > 0) ORDER BY d.id DESC LIMIT 100`)).rows.map((d) => ({ ...d, id: String(d.id) }));
  return { webhooks: hooks, failed, templates: await configs.get('webhook_templates') };
}
module.exports = { create, list, verify, remove, deliveries, replay, test, replayFailed, adminView };
