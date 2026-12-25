// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Telegram for the owner: linking the bot without copying ids, and a short daily report.
 *  - TELEGRAM_BOT_TOKEN is set on the server (from @BotFather). The admin shows a link t.me/<bot>?start=<code>; opening it
 *    and pressing Start sends "/start <code>" to the bot, Kinan sees it (getUpdates) and keeps that chat. Only the
 *    matching code links, so a stranger writing to the bot cannot take the alerts.
 *  - Once a day (TELEGRAM_REPORT_TIME or TELEGRAM_REPORT_HOUR, in TELEGRAM_REPORT_TZ; default 9:00 Malta) a report in
 *    sections: system health, orders and sales, catalog and sync, tasks, critical alerts, services.
 */
const crypto = require('crypto');
const db = require('../../db');
const { httpError } = require('../../auth');

const SID = 'telegram';
const TZ = 'Europe/Malta';
// Pasted tokens often carry spaces or a "bot" prefix: keep only the token itself (digits:letters)
const token = () => String(process.env.TELEGRAM_BOT_TOKEN || '').replace(/\s+/g, '').replace(/^bot/i, '');
const st = () => db.settings.get(SID) || {};
function save(p) { return db.settings.get(SID) ? db.settings.update(SID, p) : db.settings.insert({ id: SID, ...p }); }

async function tg(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${token()}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(15000) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) {
    const bad = r.status === 401 || r.status === 404;
    const hint = bad ? (/^\d{6,}:[\w-]{30,}$/.test(token()) ? ' — this token is not valid (revoked?). Get the current one from @BotFather.' : ' — the token does not look right: it should be digits, a colon, then about 35 letters, with no spaces.') : '';
    throw httpError(bad ? 400 : 502, `Telegram: ${j.description || r.status}${hint}`);
  }
  return j.result;
}

/** Bot name (cached) and the one-time link code. */
async function status() {
  const s = st();
  const out = { token: Boolean(token()), linked: Boolean(require('../../push').tgChat()), from_env: Boolean(process.env.TELEGRAM_CHAT_ID), report_hour: hour(), report_time: `${String(sendAt().hour).padStart(2, '0')}:${String(sendAt().minute).padStart(2, '0')}`, report_tz: zone(), last_report: s.report_ok || null };
  if (!out.token) return out;
  let bot = s.bot;
  if (!bot || s.bot_token_tail !== token().slice(-6)) {
    try { const me = await tg('getMe'); bot = me.username; save({ bot, bot_token_tail: token().slice(-6) }); } catch (e) { return { ...out, error: e.message }; }
  }
  out.bot = bot;
  if (!out.linked) {
    let code = s.code;
    if (!code || Date.now() - (s.code_at || 0) > 86400e3) { code = crypto.randomBytes(4).toString('hex'); save({ code, code_at: Date.now() }); }
    out.link = `https://t.me/${bot}?start=${code}`;
  }
  return out;
}

/** While not linked: look at the messages the bot received for "/start <code>". */
let busy = false;
async function poll() {
  if (busy || !token() || require('../../push').tgChat()) return null;
  const s = st(); if (!s.code) return null;
  busy = true;
  try {
    const ups = await tg('getUpdates', { offset: (s.update_offset || 0), timeout: 0, allowed_updates: ['message'] });
    let linked = null;
    for (const u of ups || []) {
      save({ update_offset: u.update_id + 1 });
      const m = u.message; if (!m || m.chat?.type !== 'private') continue;
      if (String(m.text || '').trim() === `/start ${s.code}` || String(m.text || '').trim() === s.code) { linked = m.chat; break; }
    }
    if (!linked) return null;
    save({ chat_id: String(linked.id), linked_at: Date.now(), linked_name: [linked.first_name, linked.last_name].filter(Boolean).join(' ') || linked.username || '', code: null });
    require('../../push').telegram('✅ Kinan is connected. You will get alerts here (new orders, problems) and a short report every morning.');
    console.log('[telegram] linked to the owner’s chat');
    return true;
  } finally { busy = false; }
}

function unlink() { save({ chat_id: null, code: null }); return { ok: true }; }
function test() { if (!require('../../push').tgOn()) throw httpError(409, 'Telegram is not linked yet'); require('../../push').telegram('👋 Test message from Kinan — Telegram works.'); return { sent: true }; }

// ---------------- daily report ----------------
// When: TELEGRAM_REPORT_TIME ("HH:MM", e.g. "08:30") or TELEGRAM_REPORT_HOUR (0–23, default 9), in TELEGRAM_REPORT_TZ
// (an IANA zone, default Europe/Malta). What: the last 24 hours, in sections (HTML, no raw data).
function validZone(z) { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } }
const zone = () => { const z = String(process.env.TELEGRAM_REPORT_TZ || '').trim(); return z && validZone(z) ? z : TZ; };
function sendAt() {
  const m = /^\s*([01]?\d|2[0-3]):([0-5]\d)\s*$/.exec(String(process.env.TELEGRAM_REPORT_TIME || ''));
  if (m) return { hour: Number(m[1]), minute: Number(m[2]) };
  return { hour: Math.min(23, Math.max(0, Math.floor(Number(process.env.TELEGRAM_REPORT_HOUR ?? 9) || 0))), minute: 0 };
}
const hour = () => sendAt().hour;
/** Local day and time in the report's zone (the name is kept from when it was always Malta). */
function malta(now = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone(), year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute) };
}
const n2 = (v) => Math.round(Number(v) * 100) / 100;
const h = (v) => String(v ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const LINE = '━━━━━━━━━━━━━━';

/** Numbers for the report, kept apart from the wording so they can be tested on their own. */
function reportData(now = Date.now()) {
  const { config } = require('../../config');
  const since = now - 86400e3;
  const cur = String(config.currency || 'usd').toUpperCase();
  const paid = db.orders.peek((o) => o.paid_at && o.paid_at >= since);
  const open = db.orders.peek((o) => o.paid_at && !['shipped', 'delivered', 'cancelled', 'refunded'].includes(o.status));
  const endedAt = (o) => o.cancelled_at || o.refunded_at || o.updated_at || 0;
  const orders = {
    paid: paid.length, ebay: paid.filter((o) => o.channel === 'ebay').length,
    revenue: n2(paid.reduce((a, o) => a + (Number(o.total) || 0), 0)), currency: cur,
    to_fulfil: open.length, late: open.filter((o) => now - o.paid_at > 3 * 86400e3).length,
    cancelled: db.orders.peek((o) => o.status === 'cancelled' && endedAt(o) >= since).length,
    refunded: db.orders.peek((o) => o.status === 'refunded' && endedAt(o) >= since).length
  };
  const catalog = {
    added: db.listings.peek((l) => (l.created_at || 0) >= since).length,
    published: db.listings.peek((l) => l.status === 'active' && (l.created_at || 0) >= since).length,
    to_review: db.listings.peek((l) => l.status === 'pending_review').length,
    sync_errors: db.listings.peek((l) => l.sync_error && ['active', 'pending_review', 'unavailable'].includes(l.status)).length,
    live: db.listings.peek((l) => l.status === 'active').length
  };
  const tasks = require('../admin/adminTasks').daySummary(since, now);
  const critical = db.admin_notifications.peek((n) => !n.is_read && !n.resolved_at && n.priority === 'critical')
    .sort((a, b) => (b.last_at || b.created_at) - (a.last_at || a.created_at)).map((n) => ({ title: n.title, count: n.count || 1 }));
  // Health: what is switched off or broken right now
  const health = [];
  try {
    const c = require('../admin/appControl').status();
    if (c.shop === 'maintenance') health.push('Shop in maintenance');
    if (c.seller === 'maintenance') health.push('Seller Center in maintenance');
    if (c.checkout === false || process.env.PAYMENTS_PAUSED === '1') health.push('Checkout paused');
    if (c.signups === false) health.push('Sign-ups paused');
  } catch { /* optional */ }
  const extra = [];
  try {
    const u = require('../../cj/client').usage();
    if (u.points_out_until) health.push('CJ points used up (refilling)');
    extra.push(`CJ: ${u.points ? `${u.points.remaining}/${u.points.total || '?'} points left` : 'points not known yet'} · background ${u.background_calls}/${u.background_limit} calls`);
  } catch { /* CJ off */ }
  try {
    const es = require('../../ebay/client').status();
    if (es.configured) {
      const blk = require('../ebay/ebay').blocker();
      if (!es.connected) health.push('eBay not connected');
      if (blk?.kind === 'hold') health.push('eBay account on hold (payment)');
      const onEbay = db.listings.peek((l) => l.ebay?.listing_id).length;
      const failed = db.listings.peek((l) => l.ebay?.error && !l.ebay?.listing_id).length;
      extra.push(`eBay: ${es.connected ? `connected${es.account ? ` as ${es.account}` : ''}` : 'not connected'} · ${onEbay} listed${failed ? ` · ${failed} not listed` : ''}${blk?.kind === 'warehouse' ? ' · UK warehouse waiting for eBay' : ''}`);
    }
  } catch { /* eBay off */ }
  try { const ai = require('../ai/ai'); if (ai.claudeKey()) { const c = ai.claudeCredit(); extra.push(`Claude: $${c.spent.toFixed(2)} of $${c.credit} spent · ≈ $${c.left.toFixed(2)} left${c.days_left != null ? ` (about ${c.days_left} days)` : ''}`); } } catch { /* optional */ }
  try {
    const d = require('../catalog/deals').publicDeals();
    if (d) extra.push(`Deals today: ${d.count}${d.campaign ? ' (sale campaign)' : ''}`);
    const c = require('../storefront/campaigns').publicInfo(now);
    if (c && !c.live) extra.push(`${c.name} starts in ${Math.ceil((c.starts - now) / 86400e3)} day(s)`);
  } catch { /* optional */ }
  try { const k = require('../catalog/keywords').status?.(); if (k && k.connected && k.last_error) health.push(`Google keywords: ${String(k.last_error).slice(0, 80)}`); } catch { /* optional */ }
  try { if (!require('../catalog/gpsr').ready()) health.push('Product safety (GPSR) details not filled in'); } catch { /* optional */ }
  const questions = db.questions?.peek ? db.questions.peek((x) => !x.answer && x.status !== 'hidden').length : 0;
  return { day: malta(now).day, zone: zone(), orders, catalog, tasks, critical, health, extra, questions, admin: `${config.publicBaseUrl}/admin` };
}

function dateLine(now) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: zone(), weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(now));
}
const shortDate = (t) => new Intl.DateTimeFormat('en-GB', { timeZone: zone(), day: 'numeric', month: 'short' }).format(new Date(t));

/** The daily report as Telegram HTML: header, orders, catalog, tasks, critical alerts. */
function report(now = Date.now()) {
  const d = reportData(now);
  const o = d.orders; const c = d.catalog; const t = d.tasks;
  const money = `${o.revenue.toFixed(2)} ${o.currency}`;
  const ok = !d.health.length && !d.critical.length;
  const out = [
    `<b>☀️ Kinan — ${h(d.day)}</b>`,
    `<i>${h(dateLine(now))} · last 24 hours · ${h(d.zone)}</i>`,
    '',
    `${o.paid} paid order(s) · ${h(money)} · ${d.critical.length ? `${d.critical.length} critical alert(s)` : 'no critical alerts'}`,
    ok ? '✅ System: all normal' : `⚠️ System: ${h(d.health.join(' · ') || 'see critical alerts')}`,
    LINE,
    '<b>🛒 Orders &amp; sales</b>',
    `• Paid orders: <b>${o.paid}</b>${o.ebay ? ` (${o.ebay} from eBay)` : ''}`,
    `• Gross revenue: <b>${h(money)}</b>`,
    `• Waiting for fulfilment: <b>${o.to_fulfil}</b>${o.late ? ` — ⚠️ ${o.late} paid more than 3 days ago` : ''}`,
    `• Cancelled: ${o.cancelled} · Refunded: ${o.refunded}`,
    LINE,
    '<b>🧺 Catalog &amp; sync</b>',
    `• New products: ${c.added} added · ${c.published} published`,
    `• Waiting for review: <b>${c.to_review}</b>`,
    `• Sync errors: ${c.sync_errors ? `<b>${c.sync_errors}</b> ⚠️` : '0'}`,
    `• Products live: ${c.live}`,
    LINE,
    '<b>✅ Tasks</b>',
    `• Completed: <b>${t.completed}</b> · In progress: ${t.in_progress} · Blocked: ${t.blocked} · Pending: ${t.pending}`
  ];
  if (t.urgent.length) {
    out.push('• Overdue or high priority:');
    for (const x of t.urgent.slice(0, 6)) out.push(`   – ${h(x.title.slice(0, 90))}${x.overdue ? ` (overdue since ${h(shortDate(x.due_at))})` : x.due_at ? ` (due ${h(shortDate(x.due_at))})` : ''}`);
    if (t.urgent.length > 6) out.push(`   – and ${t.urgent.length - 6} more`);
  } else out.push('• Nothing overdue');
  out.push(LINE, '<b>🚨 Critical alerts</b>');
  if (d.critical.length) {
    for (const a of d.critical.slice(0, 8)) out.push(`• ${h(a.title.slice(0, 110))}${a.count > 1 ? ` (×${a.count})` : ''}`);
    if (d.critical.length > 8) out.push(`• and ${d.critical.length - 8} more`);
  } else out.push('No critical issues');
  if (d.extra.length || d.questions) {
    out.push(LINE, '<b>🔌 Services</b>');
    for (const e of d.extra) out.push(`• ${h(e)}`);
    if (d.questions) out.push(`• ${d.questions} shopper question(s) waiting for an answer`);
  }
  out.push('', `<a href="${h(d.admin)}">Open the admin</a>`);
  return out.join('\n');
}

/** Admin → Settings → "Send test Telegram report": the same report, now. */
function sendReport() {
  const push = require('../../push');
  if (!push.tgOn()) throw httpError(409, 'Telegram is not linked yet');
  push.telegram(report(), { html: true });
  return { sent: true };
}

/** Every few minutes: link the bot if needed; send the morning report once a day. */
async function tick(now = Date.now()) {
  if (!token()) return null;
  await poll().catch((e) => console.warn('[telegram] link:', e.message));
  const push = require('../../push');
  if (!push.tgOn()) return null;
  await sendOutbox().catch((e) => console.warn('[telegram] outbox', e.message));
  const m = malta(now); const s = st();
  // Sent once a day, counted only when Telegram took it (a dropped connection at 9:00 used to lose the day's report)
  const at = sendAt();
  if (m.hour * 60 + m.minute < at.hour * 60 + at.minute || s.report_ok === m.day) return null;
  if (s.report_try_at && now - s.report_try_at < 30 * 60e3) return null; // one try (with its retries) at a time
  save({ last_report: m.day, report_try_at: now });
  const ok = await push.telegram(report(now), { html: true });
  if (ok) save({ report_ok: m.day, report_try_at: null });
  return ok;
}

// ---------------- outbox: messages for the owner shipped with an update ----------------
// Files in ops/telegram-outbox/*.txt are sent once each (in name order) after a deploy, then remembered,
// so reports written outside the app (e.g. a project review) reach the owner's Telegram without anyone pasting tokens.
const OUTBOX = () => process.env.TELEGRAM_OUTBOX_DIR || require('path').join(__dirname, '..', '..', '..', 'ops', 'telegram-outbox');
function split(text, max = 3400) {
  const out = []; let cur = '';
  for (const para of String(text).split(/\n{2,}/)) {
    if ((cur + '\n\n' + para).length > max && cur) { out.push(cur); cur = ''; }
    cur = cur ? `${cur}\n\n${para}` : para;
    while (cur.length > max) { out.push(cur.slice(0, max)); cur = cur.slice(max); }
  }
  if (cur) out.push(cur);
  return out;
}
async function sendOutbox() {
  const push = require('../../push');
  if (!push.tgOn()) return 0;
  const fs = require('fs');
  let files = []; try { files = fs.readdirSync(OUTBOX()).filter((f) => /\.txt$/.test(f)).sort(); } catch { return 0; }
  const sent = new Set(st().outbox_sent || []); let n = 0;
  for (const f of files) {
    if (sent.has(f)) continue;
    sent.add(f); save({ outbox_sent: [...sent].slice(-200) }); // remembered first: never sent twice, even after a crash
    for (const part of split(fs.readFileSync(require('path').join(OUTBOX(), f), 'utf8'))) await push.telegram(part);
    n++;
  }
  return n;
}

module.exports = { status, poll, unlink, test, report, reportData, sendReport, tick, malta, sendAt, sendOutbox, split };
