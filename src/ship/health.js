// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * How each Kinan Ship provider is doing: the last success and the last error per operation (quote, book, track), and a
 * short error log for Admin. After repeated outages a provider is paused for a moment, so one that is down neither slows
 * nor hides the others. Kept in db.settings; no request, address, key or account number is stored.
 */
const db = require('../db');

const ID = 'kinan_ship_health';
const LOG_MAX = 100; const OK_EVERY_MS = 10 * 60e3;
const PAUSE = { outage: { after: 4, ms: 2 * 60e3 }, credentials: { after: 2, ms: 10 * 60e3 } };
const pauses = new Map(); // provider → { fails, until, kind }

const doc = () => db.settings.get(ID) || { providers: {}, log: [] };
function save(next) { const { id, ...rest } = next; if (db.settings.get(ID)) db.settings.update(ID, rest); else db.settings.insert({ id: ID, ...rest }); }

/** What went wrong: credentials (401/403), outage (no answer, 429, 5xx), request (the shipment was refused) or response. */
function classify(e) {
  const http = Number(String(e?.message).match(/HTTP (\d{3})/)?.[1]) || null;
  const kind = http === 401 || http === 403 ? 'credentials' : http === 408 || http === 429 || http >= 500 || /timeout|unreachable/i.test(String(e?.message)) ? 'outage' : http >= 400 ? 'request' : 'response';
  return { kind, http };
}
/** The provider's words without e-mail addresses or long numbers. */
const clean = (s) => String(s || '').replace(/[^\s@]+@[^\s@]+/g, '…').replace(/\d{5,}/g, '…').replace(/\s+/g, ' ').slice(0, 160);

function ok(id, op, now = Date.now()) {
  pauses.delete(id);
  const d = doc(); const last = d.providers[id]?.[op];
  if (last?.ok_at && now - last.ok_at < OK_EVERY_MS && !(last.error_at > last.ok_at)) return;
  save({ ...d, providers: { ...d.providers, [id]: { ...d.providers[id], [op]: { ...last, ok_at: now } } } });
}
function failed(id, op, error, now = Date.now()) {
  const { kind, http } = classify(error); const message = clean(error?.message);
  const rule = PAUSE[kind];
  if (rule) {
    const p = pauses.get(id); const fails = (p?.kind === kind ? p.fails : 0) + 1;
    pauses.set(id, { kind, fails, until: fails >= rule.after ? now + rule.ms : 0 });
  }
  const d = doc();
  save({ ...d, providers: { ...d.providers, [id]: { ...d.providers[id], [op]: { ...d.providers[id]?.[op], error_at: now, error: message, kind } } },
    log: [{ at: now, provider: id, op, kind, http, message }, ...(d.log || [])].slice(0, LOG_MAX) });
}
const paused = (id, now = Date.now()) => (pauses.get(id)?.until || 0) > now;

/** Runs one call to a provider and remembers how it went. */
async function run(id, op, fn) {
  if (paused(id)) throw new Error('paused after repeated errors');
  try { const out = await fn(); ok(id, op); return out; } catch (e) { failed(id, op, e); throw e; }
}

module.exports = { run, ok, failed, paused, classify, of: (id) => doc().providers[id] || {}, log: () => doc().log || [], _reset: () => pauses.clear() };
