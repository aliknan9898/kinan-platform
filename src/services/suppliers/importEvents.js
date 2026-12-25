// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Live feed of the product imports (AliExpress, CJ, category shops) for Admin → Imports.
 * Everything is kept in memory in fixed-size buffers: no database writes, and no growth with the catalogue.
 * The feed belongs to the process that runs the imports; after a restart it starts empty.
 */
const MAX_EVENTS = 200;
const MAX_LISTENERS = 20;
const MINUTES = 60;
const KINDS = new Set(['checked', 'added', 'staged', 'rejected', 'deferred']);

const events = [];
const listeners = new Set();
const minutes = new Map(); // minute number → { checked, added, staged, rejected, deferred }
let seq = 0;

const text = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

function emit(source, type, data = {}) {
  const at = Date.now();
  const event = { seq: ++seq, at, source: text(source, 30), type: text(type, 30) };
  for (const key of ['title', 'reason', 'note', 'dept', 'id', 'item', 'worker']) if (data[key] != null && data[key] !== '') event[key] = text(data[key], 140);
  for (const key of ['count', 'cost', 'price', 'days', 'ms', 'orders']) if (Number.isFinite(data[key])) event[key] = data[key];
  events.push(event);
  if (events.length > MAX_EVENTS) events.shift();
  if (KINDS.has(event.type)) {
    const minute = Math.floor(at / 60e3);
    const row = minutes.get(minute) || { checked: 0, added: 0, staged: 0, rejected: 0, deferred: 0 };
    row[event.type]++;
    minutes.set(minute, row);
    for (const old of minutes.keys()) if (old <= minute - MINUTES) minutes.delete(old);
  }
  for (const listener of listeners) { try { listener(event); } catch { listeners.delete(listener); } }
  return event;
}

/** The last hour, one row per minute, oldest first (minutes without work are zero). */
function timeline(at = Date.now()) {
  const current = Math.floor(at / 60e3);
  return Array.from({ length: MINUTES }, (_, i) => {
    const minute = current - MINUTES + 1 + i;
    const row = minutes.get(minute);
    return { t: minute * 60e3, checked: row?.checked || 0, added: (row?.added || 0) + (row?.staged || 0), rejected: row?.rejected || 0 };
  });
}

function subscribe(listener) {
  if (listeners.size >= MAX_LISTENERS) return null;
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** What each import is doing right now. Counters only: never the backlog or the list of tried products. */
function status() {
  const brief = (run) => run ? {
    started_at: run.started_at || null, ended_at: run.finished_at || run.done_at || null, by: run.by || null, target: Number(run.target) || 0,
    added: run.added || 0, staged: run.staged || 0, checked: run.checked || 0, skipped: run.skipped || 0, deferred: run.deferred || 0,
    current: run.current ? text(run.current, 140) : null, error: run.error ? text(run.error, 200) : null, queries: run.queries || null, workers: run.workers || null,
    reasons: Object.fromEntries(Object.entries(run.reasons || {}).sort((a, b) => b[1] - a[1]).slice(0, 8))
  } : null;
  const ae = require('./aeSourcing').status();
  const sourcing = require('./sourcing');
  const cj = sourcing.brief();
  const best = require('./cj').autoState();
  return {
    now: Date.now(), seq,
    jobs: require('../../jobOwner').mode(),
    memory: require('./importGuard').check(),
    aliexpress: { connected: require('./aliexpress').apiReady(), running: ae.running, run: brief(ae.current || ae.last), today: ae.today + ae.today_staged, prefs: ae.prefs, ai_backlog: ae.ai_backlog, pace: require('../../aliexpress/client').pace() },
    cj: { connected: require('../../cj/client').enabled(), running: cj.running, run: brief(cj.run), today: cj.today, per_day: cj.per_day, usage: require('../../cj/client').usage() },
    cj_best: { running: Boolean(best.running), run: brief(best) },
    shops: require('../catalog/brandShops').coverage()
  };
}

const snapshot = () => ({ status: status(), timeline: timeline(), events: events.slice().reverse() });

/** Server-sent events. The connection ends after 10 minutes and the browser reconnects, so a sign-out takes effect. */
function stream(req, res) {
  let unsubscribe = null; const timers = [];
  const close = () => { unsubscribe?.(); unsubscribe = null; for (const t of timers.splice(0)) clearInterval(t); if (!res.writableEnded) res.end(); };
  const write = (name, data) => {
    if (res.writableEnded || res.destroyed) return close();
    // A reader that stopped reading is dropped instead of buffering its events in memory
    if (res.writableLength > 512 * 1024) return close();
    res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  unsubscribe = subscribe((event) => write('import', event));
  if (!unsubscribe) throw Object.assign(new Error('Too many live import screens are open'), { status: 503 });
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no', 'X-Content-Type-Options': 'nosniff' });
  res.write('retry: 5000\n\n');
  write('snapshot', snapshot());
  timers.push(setInterval(() => write('status', { status: status(), timeline: timeline() }), 4000));
  timers.push(setTimeout(close, 10 * 60e3));
  for (const t of timers) t.unref?.();
  req.on('close', close); res.on('error', close);
}

module.exports = { emit, timeline, subscribe, snapshot, status, stream, MAX_EVENTS, _reset() { events.length = 0; minutes.clear(); listeners.clear(); }, _listeners: () => listeners.size };
