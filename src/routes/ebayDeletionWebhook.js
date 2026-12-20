'use strict';

const { createHash } = require('node:crypto');
const { challenge } = require('../ebay/client');

let received = 0; let summary = null;

async function handle(req, res, { url, send, readRaw, publicBaseUrl }) {
  if (req.method === 'GET') {
    const code = url.searchParams.get('challenge_code');
    if (!code || code.length > 512) return send(res, 400, { error: 'Invalid challenge_code' });
    const endpoint = process.env.EBAY_DELETION_ENDPOINT || publicBaseUrl + '/webhooks/ebay/deletion';
    const token = process.env.EBAY_VERIFICATION_TOKEN;
    const challengeResponse = token ? createHash('sha256').update(code).update(token).update(endpoint).digest('hex') : challenge(code, endpoint);
    return send(res, 200, { challengeResponse });
  }
  if (req.method === 'POST') {
    const raw = await readRaw(req);
    try { JSON.parse(raw); } catch { return send(res, 400, { error: 'Invalid notification JSON' }); }
    // Receipt only. Never log the notification body or account identifiers. eBay sends these for every
    // marketplace account, many per minute, so the log gets one hourly count instead of a line each.
    received += 1;
    if (!summary) summary = setTimeout(() => { console.info(`[ebay] ${received} marketplace account deletion notification(s) received in the last hour`); received = 0; summary = null; }, 3600e3).unref();
    return send(res, 200, { ok: true });
  }
  return send(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, POST' });
}

/** Notifications counted since the last hourly log line (for tests and diagnostics). */
const pending = () => received;

module.exports = { handle, pending };
