// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const crypto = require('crypto');
const db = require('./db');
const { config } = require('./config');
const { verifyMessage } = require('./taobao/sign');
const { parseJson } = require('./taobao/client');
const stripe = require('./payments/stripe');
const orders = require('./services/orders');

/** Taobao Message Service: verify on RAW body, store, ack 200 fast (<500 ms), process later. */
function taobao(rawBody, headers) {
  if (!verifyMessage(rawBody, headers.authorization, config.appKey, config.appSecret)) return { status: 401, body: 'invalid signature' };
  let msg;
  try { msg = parseJson(rawBody); } catch { return { status: 400, body: 'bad json' }; }
  const key = `msg_tb_${crypto.createHash('sha1').update(rawBody).digest('hex')}`;
  if (!db.inbox.get(key)) db.inbox.insert({ id: key, source: 'taobao', msg, processed: false });
  return { status: 200, body: 'ok' };
}

const receiver = process.env.RENDER_SERVICE_ID || null;
const supplierHandlers = {
  cj: (msg) => require('./services/cj').handleQueuedWebhook(msg),
  nss: (msg) => require('./services/nss').onWebhook(msg),
  chinadivision: (msg) => require('./services/chinadivision').onWebhook(msg),
  track17: (msg) => require('./ship/tracking').onWebhook(msg)
};

async function queueSupplier(source, raw) {
  let msg;
  try { msg = JSON.parse(raw); } catch { return { status: 400, body: { ok: false } }; }
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return { status: 400, body: { ok: false } };
  const identity = source === 'cj' && msg.messageId ? String(msg.messageId) : raw;
  const id = `msg_${source}_${crypto.createHash('sha256').update(identity).digest('hex')}`;
  try {
    await db.inbox.insertOnce({ id, source, receiver, msg, processed: false });
    return { status: 200, body: { ok: true } };
  } catch {
    // A provider can retry an event we failed to persist.
    console.error(`[${source}] could not persist webhook`);
    return { status: 503, body: { ok: false } };
  }
}

async function applySupplierEvent(item) {
  const pool = db.pgPool();
  let client;
  let locked = false;
  try {
    if (pool) {
      client = await pool.connect();
      const lock = await client.query('SELECT pg_try_advisory_lock(4219, hashtext($1)) AS acquired', [item.id]);
      locked = lock.rows[0].acquired;
      if (!locked) return;
      const saved = await client.query("SELECT doc FROM kinan_docs WHERE coll = 'inbox' AND id = $1", [item.id]);
      const current = saved.rows[0]?.doc;
      db.inbox.refreshCached(item.id, current);
      if (!current || current.processed || (current.retry_at || 0) > Date.now()) return;
      item = current;
    }
    try {
      await supplierHandlers[item.source](item.msg);
      db.inbox.update(item.id, { processed: true, processed_at: Date.now(), msg: null });
    } catch {
      const attempts = (item.attempts || 0) + 1;
      const retryAt = Date.now() + Math.min(3600e3, 30000 * 2 ** Math.min(attempts - 1, 7));
      db.inbox.update(item.id, { attempts, retry_at: retryAt });
      console.warn(`[${item.source}] webhook processing failed (attempt ${attempts})`);
    }
    await db.flush();
  } finally {
    if (client) {
      try {
        if (locked) await client.query('SELECT pg_advisory_unlock(4219, hashtext($1))', [item.id]);
        client.release();
      } catch (error) { client.release(error); }
    }
  }
}

let supplierRun;
async function processSupplierInbox() {
  if (supplierRun) return supplierRun;
  supplierRun = (async () => {
    const pending = db.inbox.peek((item) => Object.hasOwn(supplierHandlers, item.source)
      && item.receiver === receiver && !item.processed && (item.retry_at || 0) <= Date.now()).slice(0, 25);
    for (const item of pending) await applySupplierEvent(item);
  })();
  try { await supplierRun; } finally { supplierRun = null; }
}

/**
 * Stripe: verify signature, answer at once, act in the background (idempotent).
 * The event is marked processed only once its work succeeded: if it fails, Stripe's next delivery of the same event
 * runs it again (and checkUnpaidCards() catches anything still missed).
 */
const stripeRunning = new Set();
/** Stripe events Kinan acts on (others are acknowledged and ignored). */
const actedOn = (type) => type === 'payment_intent.succeeded' || Object.hasOwn(require('./services/stripeEvents').HANDLERS, type || '');
async function processStripeItem(item) {
  if (!item || item.processed || stripeRunning.has(item.id)) return;
  stripeRunning.add(item.id);
  try {
    const type = item.msg?.type;
    const other = require('./services/stripeEvents').HANDLERS[type];
    if (other) {
      if (!item.msg.object) throw new Error('Missing persisted event object; manual reconciliation required');
      await other(item.msg.object);
    } else {
      const pi = item.msg?.payment_intent;
      if (!pi) throw new Error('Missing persisted payment intent; manual reconciliation required');
      if (pi?.metadata?.ship_booking_id) await require('./ship/bookings').paid(pi); // Kinan Ship booking
      else if (pi?.metadata?.parcel_job_id) await require('./services/parcelCare').paid(pi); // service on a stored parcel
      else if (String(pi?.metadata?.order_id || '').startsWith('gc_')) await require('./services/giftcards').paid(pi);
      else await orders.stripePaid(pi);
    }
    db.inbox.update(item.id, { processed: true, processed_at: Date.now() });
    await db.flush();
  } catch (e) {
    console.error('[stripe→paid]', e.message);
    // The inbox runs every 30 seconds: wait longer after each failure, up to an hour
    db.inbox.update(item.id, (x) => ({ ...x, attempts: (x.attempts || 0) + 1, retry_at: Date.now() + Math.min(3600e3, 30000 * 2 ** Math.min(x.attempts || 0, 7)), last_error: String(e.message).slice(0, 300) }));
    try { await db.flush(); } catch (flushError) { console.error('[stripe] failed to persist retry', flushError.message); }
  } finally { stripeRunning.delete(item.id); }
}
async function stripeHook(rawBody, headers) {
  if (!stripe.verifyWebhook(rawBody, headers['stripe-signature'])) return { status: 400, body: 'invalid signature' };
  let evt;
  try { evt = JSON.parse(rawBody); } catch { return { status: 400, body: 'bad json' }; }
  if (!evt?.id || !evt?.type) return { status: 400, body: 'invalid event' };
  const key = `msg_st_${evt.id}`;
  const seen = db.inbox.get(key);
  if (seen?.processed || stripeRunning.has(key)) return { status: 200, body: 'dup' };
  const acted = actedOn(evt.type);
  if (!seen) db.inbox.insert({ id: key, source: 'stripe', msg: { type: evt.type, id: evt.id, ...(evt.type === 'payment_intent.succeeded' ? { payment_intent: evt.data?.object } : acted ? { object: evt.data?.object } : {}) }, processed: !acted });
  try { await db.flush(); } catch (e) {
    console.error('[stripe] inbox persistence failed', e.message);
    return { status: 503, body: 'retry later' };
  }
  if (acted) {
    // Persist before acknowledgement; process and replay asynchronously.
    void processStripeItem(db.inbox.get(key));
  }
  return { status: 200, body: 'ok' };
}

/**
 * Safety net for card payments: unpaid orders whose PaymentIntent Stripe says succeeded are marked paid
 * (a webhook that failed or never arrived). Orders from the last 3 days, each checked at most once an hour.
 */
async function checkUnpaidCards(now = Date.now()) {
  if (stripe.demoMode()) return 0;
  let n = 0;
  const due = db.orders.all((o) => o.status === 'pending_payment' && o.payment?.provider === 'stripe' && /^pi_/.test(o.payment?.intent_id || '')
    && now - o.created_at > 10 * 60e3 && now - o.created_at < 3 * 86400e3 && now - (o.payment.checked_at || 0) > 3600e3).slice(-50);
  for (const o of due) {
    db.orders.update(o.id, (x) => ({ ...x, payment: { ...x.payment, checked_at: now } }));
    try {
      const pi = await stripe.retrieveIntent(o.payment.intent_id);
      if (pi && pi.status === 'succeeded') { await orders.stripePaid(pi); n++; }
    } catch (e) { console.warn('[stripe] check unpaid', o.id, e.message); }
  }
  // Money still owed to a customer because an automatic refund failed
  for (const o of db.orders.all((x) => x.refund_due?.intent)) {
    try {
      const pi = await stripe.retrieveIntent(o.refund_due.intent);
      if (pi && pi.status === 'succeeded') await orders.stripePaid(pi);
    } catch (e) { console.warn('[stripe] refund still due', o.id, e.message); }
  }
  try { n += await require('./ship/bookings').checkUnpaid(); } catch (e) { console.warn('[stripe] check unpaid ship bookings', e.message); }
  if (n) console.log(`[stripe] ${n} paid order(s) found by the hourly check`);
  return n;
}

let running = false;
/** Work through stored messages. `sources`: which ones (the payment jobs alone handle Stripe only). */
async function processInbox({ sources = ['stripe', 'taobao'] } = {}) {
  if (running) return;
  running = true;
  try {
    // Recover acknowledged Stripe events left unfinished by a crash/restart.
    for (const item of db.inbox.all((m) => sources.includes('stripe') && m.source === 'stripe' && actedOn(m.msg?.type) && !m.processed && (m.retry_at || 0) <= Date.now())) {
      await processStripeItem(item);
    }
    for (const item of db.inbox.all((m) => sources.includes('taobao') && m.source === 'taobao' && !m.processed)) {
      const { msg } = item;
      const type = Number(msg.message_type);
      const d = msg.data || {};
      try {
        if (type === 3 || type === 8) {
          // Messages are unordered → never trust the payload status, re-query the API
          const outer = d.outer_purchase_id;
          const pid = String(d.purchase_id ?? d.purchaseOrderId ?? '');
          const hit = orders.findSub((s) => (outer && s.outer_purchase_id === outer) || (pid && (s.purchase_ids || []).includes(pid)));
          if (hit) await orders.syncSub(hit.order.id, hit.sub.outer_purchase_id);
        } else if (type === 9) {
          const pid = String(d.purchaseOrderId ?? '');
          const hit = orders.findSub((s) => (s.purchase_ids || []).includes(pid));
          if (hit) db.orders.update(hit.order.id, (x) => ({ ...x, refund_updates: [...(x.refund_updates || []), { refund_id: d.refundId, kind: d.messageType, at: d.businessTime }] }));
        }
        db.inbox.update(item.id, { processed: true, processed_at: Date.now() });
      } catch (e) {
        db.inbox.update(item.id, { attempts: (item.attempts || 0) + 1, last_error: e.message, processed: (item.attempts || 0) >= 4 });
      }
    }
  } finally { running = false; }
}

module.exports = { taobao, stripeHook, processInbox, checkUnpaidCards, queueSupplier, processSupplierInbox };
