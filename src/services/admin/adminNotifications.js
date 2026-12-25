// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Admin notification feed: one structured record per thing the owner should know about.
 *   { type: order|catalog|task|system, priority: critical|warning|info, title, message, action_url, is_read, created_at }
 * Background jobs call notify() with a `key`: while an unread notification with that key exists it is updated in place
 * (count + latest text) instead of adding another one, so a sync that fails every 5 minutes is one line, not hundreds.
 * Older notifications are trimmed (MAX_KEEP newest, read ones after KEEP_DAYS).
 */
const db = require('../../db');
const { httpError } = require('../../auth');

const TYPES = ['order', 'catalog', 'task', 'system'];
const PRIORITIES = ['critical', 'warning', 'info'];
const RANK = { critical: 0, warning: 1, info: 2 };
const MAX_KEEP = 1000;
const KEEP_DAYS = 60;
const TABS = {
  all: () => true,
  unread: (n) => !n.is_read,
  critical: (n) => n.priority === 'critical',
  orders: (n) => n.type === 'order',
  system: (n) => n.type === 'system' || n.type === 'catalog' || n.type === 'task'
};
const coll = () => db.admin_notifications;
const clip = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
// Only links inside the admin (or the site): never an arbitrary URL in the bell
const safeUrl = (u) => (typeof u === 'string' && /^\/(?!\/)[\w\-./?#=&%]*$/.test(u) ? u : null);

/** Add (or refresh) a notification. Returns the stored record. */
function notify({ type = 'system', priority = 'info', title, message = '', action_url = null, key = null } = {}, now = Date.now()) {
  if (!TYPES.includes(type)) throw new Error(`notification type ${type}`);
  if (!PRIORITIES.includes(priority)) throw new Error(`notification priority ${priority}`);
  const t = clip(title, 160);
  if (!t) throw new Error('notification title');
  const doc = { type, priority, title: t, message: clip(message, 600), action_url: safeUrl(action_url) };
  const k = key ? clip(key, 200) : null;
  const open = k && coll().find((n) => n.key === k && !n.is_read && !n.resolved_at);
  if (open) {
    // Same unread alert again: keep one line, bring it to the top, raise it if it got worse
    const priority2 = RANK[doc.priority] < RANK[open.priority] ? doc.priority : open.priority;
    return coll().update(open.id, { ...doc, priority: priority2, count: (open.count || 1) + 1, last_at: now });
  }
  const created = coll().insert({ ...doc, key: k, is_read: false, read_at: null, resolved_at: null, count: 1, last_at: now, created_at: now });
  prune(now);
  return created;
}

/** The cause went away (a background check no longer sees it): the unread alert is closed and marked read. */
function resolve(key, now = Date.now()) {
  let n = 0;
  for (const x of coll().all((d) => d.key === key && !d.resolved_at)) { coll().update(x.id, { resolved_at: now, is_read: true, read_at: x.read_at || now }); n++; }
  return n;
}

function prune(now = Date.now()) {
  const all = coll().peek().slice().sort((a, b) => (b.last_at || b.created_at) - (a.last_at || a.created_at));
  const old = now - KEEP_DAYS * 86400e3;
  all.forEach((n, i) => { if (i >= MAX_KEEP || (n.is_read && (n.last_at || n.created_at) < old)) coll().remove(n.id); });
}

const view = (n) => ({ id: n.id, type: n.type, priority: n.priority, title: n.title, message: n.message, action_url: n.action_url, is_read: Boolean(n.is_read), count: n.count || 1, created_at: n.created_at, last_at: n.last_at || n.created_at, resolved: Boolean(n.resolved_at) });
// Unread first, then the most urgent, then the newest
const order = (a, b) => Number(a.is_read) - Number(b.is_read) || RANK[a.priority] - RANK[b.priority] || (b.last_at || b.created_at) - (a.last_at || a.created_at);

function list({ tab = 'all', limit = 50, before = null } = {}) {
  const pick = TABS[tab];
  if (!pick) throw httpError(400, 'Unknown tab');
  const max = Math.min(200, Math.max(1, Number(limit) || 50));
  let items = coll().peek(pick);
  if (before) items = items.filter((n) => (n.last_at || n.created_at) < Number(before));
  items = items.sort(order);
  return { tab, total: items.length, items: items.slice(0, max).map(view), counts: counts() };
}

function counts() {
  const all = coll().peek();
  const unread = all.filter((n) => !n.is_read);
  return { all: all.length, unread: unread.length, critical: unread.filter((n) => n.priority === 'critical').length, orders: unread.filter((n) => n.type === 'order').length, system: unread.filter((n) => n.type !== 'order').length };
}

/** For the header bell: the unread count and the few most urgent unread items. */
function summary(limit = 5) {
  const unread = coll().peek((n) => !n.is_read).sort(order);
  return { unread: unread.length, critical: unread.filter((n) => n.priority === 'critical').length, latest: unread.slice(0, limit).map(view) };
}

function markRead(id, now = Date.now()) {
  const n = coll().get(String(id || ''));
  if (!n) throw httpError(404, 'Notification not found');
  return view(n.is_read ? n : coll().update(n.id, { is_read: true, read_at: now }));
}

function markAllRead({ tab = 'all' } = {}, now = Date.now()) {
  const pick = TABS[tab];
  if (!pick) throw httpError(400, 'Unknown tab');
  const unread = coll().all((n) => !n.is_read && pick(n));
  for (const n of unread) coll().update(n.id, { is_read: true, read_at: now });
  return { marked: unread.length, counts: counts() };
}

// ---------------- background: alerts from the exceptions queue ----------------
const AREA_TYPE = { order: 'order', supplier: 'order', carrier: 'order', warehouse: 'order', catalog: 'catalog', finance: 'system' };
const SEV_PRIORITY = { high: 'critical', medium: 'warning', low: 'info' };

/**
 * Turn the live exceptions queue (services/orders/exceptions.js) into notifications: one per item, refreshed while it stays
 * open, closed when it goes away. Low-severity items stay in the queue only (no bell noise).
 */
function syncFromExceptions(items = require('../orders/exceptions').collect(), now = Date.now()) {
  const seen = new Set();
  let added = 0;
  for (const x of items) {
    const priority = SEV_PRIORITY[x.severity] || 'warning';
    if (priority === 'info') continue;
    const key = `exc:${x.key}`;
    seen.add(key);
    const open = coll().find((n) => n.key === key && !n.resolved_at);
    if (open) continue; // already known (read or not): no repeat while the cause stays the same
    notify({ type: AREA_TYPE[x.area] || 'system', priority, title: x.title, message: x.detail || '', action_url: '/admin#section/exceptions', key }, now);
    added++;
  }
  let resolved = 0;
  for (const n of coll().all((d) => d.key && d.key.startsWith('exc:') && !d.resolved_at && !seen.has(d.key))) resolved += resolve(n.key, now);
  return { added, resolved };
}

module.exports = { notify, resolve, list, summary, counts, markRead, markAllRead, syncFromExceptions, prune, TYPES, PRIORITIES, TABS: Object.keys(TABS) };
