// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Notification centre of every Kinan app (Shop, Reels, Ship, Seller Center, Warehouse, Admin).
 *  - Personal notifications: push.toUser() records each message here, so the bell in the app shows it even when the
 *    phone has notifications switched off.
 *  - Broadcasts: a message an admin writes in Admin → Send notification, for one app or several, now or later. It is
 *    stored once and shown in the inbox of everyone who uses that app; phones that allowed notifications also get a push.
 * Admin's own bell keeps using services/adminNotifications.js; a broadcast to Admin becomes a line in that feed.
 */
const db = require('../db');
const { httpError } = require('../auth');
const campaigns = require('./campaigns');

/** `feeds`: whose personal notifications the app's bell shows (Reels shoppers buy with their Kinan Shop account). */
const APPS = {
  shop: { name: 'Kinan Shop', url: '/shop', roles: ['buyer'], feeds: ['shop'] },
  seller: { name: 'Seller Center', url: '/seller', roles: ['seller', 'kinan_store'], feeds: ['seller'] },
  ship: { name: 'Kinan Ship', url: '/ship', roles: ['buyer', 'seller'], feeds: ['ship'] },
  reels: { name: 'KINAN Reels', url: '/reels', roles: ['buyer'], feeds: ['reels', 'shop'] },
  warehouse: { name: 'Warehouse', url: '/warehouse', roles: ['warehouse', 'admin'], feeds: ['warehouse'] },
  admin: { name: 'Admin', url: '/admin', roles: ['admin'], feeds: [] }
};
const MAX_PER_USER = 100;
const KEEP_DAYS = 90;
const MAX_AHEAD = 180 * 86400e3;
const STUCK_AFTER = 30 * 60e3;

const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, max);
/** Only addresses inside Kinan: a notification can never send people to another site. */
const safeUrl = (u) => (typeof u === 'string' && u.length <= 300 && /^\/(?![/\\])[\w\-./?#=&%]*$/.test(u) ? u : null);

/** The app a link belongs to (`/seller#/orders` → seller). Everything else is Kinan Shop. */
function appOfUrl(url) {
  const m = /^\/(seller|warehouse|ship|reels|admin)(?=[/?#]|$)/.exec(String(url || ''));
  return m ? m[1] : 'shop';
}

// ---------------- personal notifications ----------------
function record(userId, { app, title, body, ar, url }, now = Date.now()) {
  if (!userId || !title || !APPS[app || appOfUrl(url)]) return null;
  const doc = db.user_notifications.insert({
    user_id: userId, app: app || appOfUrl(url), title: text(title, 120), body: text(body, 400),
    title_ar: text(ar?.title, 120) || null, body_ar: text(ar?.body, 400) || null, url: safeUrl(url), read_at: null, created_at: now
  });
  const mine = db.user_notifications.peek((n) => n.user_id === userId);
  if (mine.length > MAX_PER_USER) mine.sort((a, b) => a.created_at - b.created_at).slice(0, mine.length - MAX_PER_USER).forEach((n) => db.user_notifications.remove(n.id));
  return doc;
}

const stateId = (userId) => `nst_${userId}`;
const readBroadcasts = (userId) => new Set(db.notification_state.get(stateId(userId))?.read || []);
function markBroadcasts(userId, ids) {
  if (!ids.length) return;
  const alive = new Set(db.broadcasts.peek().map((b) => b.id));
  const read = [...new Set([...readBroadcasts(userId), ...ids])].filter((id) => alive.has(id));
  if (db.notification_state.get(stateId(userId))) db.notification_state.update(stateId(userId), { read });
  else db.notification_state.insert({ id: stateId(userId), user_id: userId, read });
}

const allowed = (user, app) => Boolean(user && user.status !== 'deleted' && (APPS[app].roles.includes(user.role) || user.owner));
/** Is this broadcast for this person in this app? People who joined later do not see old announcements. */
function reaches(b, user, app) {
  if (!['sending', 'sent', 'interrupted'].includes(b.status) || !b.apps.includes(app)) return false;
  if (b.user_ids && !b.user_ids.includes(user.id)) return false;
  if (b.lang && (user.lang === 'ar' ? 'ar' : 'en') !== b.lang) return false;
  return allowed(user, app) && (user.created_at || 0) <= b.sent_at;
}

function rows(user, app) {
  const feeds = APPS[app].feeds;
  const read = readBroadcasts(user.id);
  return [
    ...db.user_notifications.peek((n) => n.user_id === user.id && feeds.includes(n.app)).map((n) => ({ ...n, is_read: Boolean(n.read_at) })),
    ...db.broadcasts.peek((b) => reaches(b, user, app)).map((b) => ({ ...b, broadcast: true, created_at: b.sent_at, url: b.url || APPS[app].url, is_read: read.has(b.id) }))
  ].sort((a, b) => b.created_at - a.created_at);
}
const view = (n) => ({ id: n.id, title: n.title, body: n.body, title_ar: n.title_ar || null, body_ar: n.body_ar || null, url: n.url || null, announcement: Boolean(n.broadcast), is_read: n.is_read, created_at: n.created_at });

function needApp(app) { if (!Object.hasOwn(APPS, app)) throw httpError(400, 'Unknown app'); return app; }

/** The bell of one app. `user` is the stored user record. */
function inbox(user, app, { limit = 40 } = {}) {
  needApp(app);
  const all = rows(user, app);
  return { app, unread: all.filter((n) => !n.is_read).length, items: all.slice(0, Math.min(100, Math.max(1, Number(limit) || 40))).map(view) };
}
/** Mark one notification (or, without an id, everything in this app) as read. */
function markRead(user, app, id = null, now = Date.now()) {
  needApp(app);
  const list = rows(user, app).filter((n) => !n.is_read && (!id || n.id === id));
  for (const n of list) if (!n.broadcast) db.user_notifications.update(n.id, { read_at: now });
  markBroadcasts(user.id, list.filter((n) => n.broadcast).map((n) => n.id));
  return inbox(user, app);
}

function forgetUser(userId) {
  for (const n of db.user_notifications.peek((x) => x.user_id === userId)) db.user_notifications.remove(n.id);
  if (db.notification_state.get(stateId(userId))) db.notification_state.remove(stateId(userId));
}
function prune(now = Date.now()) {
  const old = db.user_notifications.peek((x) => now - x.created_at > KEEP_DAYS * 86400e3);
  for (const n of old) db.user_notifications.remove(n.id);
  return old.length;
}

// ---------------- broadcasts ----------------
const accounts = (app) => db.users.peek((u) => u.status === 'active' && !u.system && allowed({ ...u, owner: false }, app));
const appsOf = (d) => (Array.isArray(d.apps) && d.apps.length ? d.apps : [d.app || 'shop']);
/** Browsers and phones that get the push: registered from one of the apps, by an account the broadcast is for. */
function targets(b) {
  const people = new Map();
  for (const app of b.apps) for (const u of accounts(app)) if (reaches({ ...b, status: 'sent', sent_at: b.sent_at || Date.now() }, u, app)) people.set(u.id, [...(people.get(u.id) || []), app]);
  const pick = (d) => people.get(d.user_id)?.some((app) => appsOf(d).includes(app));
  return { people, subs: db.push_subs.all(pick), devices: db.devices.all(pick) };
}

function parse(b = {}, now = Date.now()) {
  const apps = [...new Set(Array.isArray(b.apps) ? b.apps.map(String) : [])];
  if (!apps.length) throw httpError(400, 'Choose at least one app');
  apps.forEach(needApp);
  let title = text(b.title, 80); let titleAr = text(b.title_ar, 80); let body = text(b.body, 200); let bodyAr = text(b.body_ar, 200);
  if (!title && !titleAr) throw httpError(400, 'Write a title');
  if (!body && !bodyAr) throw httpError(400, 'Write the message');
  // One language is enough: the other readers see the same text
  title = title || titleAr; titleAr = titleAr || title; body = body || bodyAr; bodyAr = bodyAr || body;
  const typed = text(b.url, 301);
  const url = typed ? safeUrl(typed) : null;
  if (typed && !url) throw httpError(400, 'The link must be a page inside Kinan, for example /shop#/deals');
  const lang = ['ar', 'en'].includes(b.lang) ? b.lang : null;
  let userIds = null; const email = text(b.email, 200).toLowerCase();
  if (email) {
    userIds = db.users.peek((u) => u.email === email && u.status === 'active' && apps.some((app) => allowed({ ...u, owner: false }, app))).map((u) => u.id);
    if (!userIds.length) throw httpError(404, 'No active account with this email uses the chosen app');
  }
  let at = null;
  if (b.send_at) {
    at = campaigns.maltaTime(String(b.send_at).slice(0, 16));
    if (!Number.isFinite(at)) throw httpError(400, 'Choose a date and time');
    if (at <= now) throw httpError(400, 'This time has already passed');
    if (at - now > MAX_AHEAD) throw httpError(400, 'Schedule up to 180 days ahead');
  }
  return { apps, title, title_ar: titleAr, body, body_ar: bodyAr, url, lang, user_ids: userIds, email: email || null, send_at: at };
}

const REQUEST_ID = /^[A-Za-z0-9_-]{8,80}$/;
/** Write a notification: it leaves at once, or at `send_at` (Malta time). A repeated `request_id` never sends twice. */
function create(body, admin, now = Date.now()) {
  const requestId = body?.request_id ? String(body.request_id) : null;
  if (requestId && !REQUEST_ID.test(requestId)) throw httpError(400, 'Invalid request id');
  const earlier = requestId && db.broadcasts.find((b) => b.request_id === requestId);
  if (earlier) return adminView(earlier);
  const doc = db.broadcasts.insert({ ...parse(body, now), request_id: requestId, status: 'scheduled', created_by: admin?.id || null, created_by_name: admin?.name || admin?.email || null, created_at: now, sent_at: null, pushed: 0, push_targets: 0 });
  if (!doc.send_at) deliver(doc.id, now).catch((e) => console.warn('[broadcast]', e.message));
  return adminView(db.broadcasts.get(doc.id));
}

/** Claimed (status `sending`) and saved before the first push, so a restart in the middle never sends it again. */
async function deliver(id, now = Date.now()) {
  const b = db.broadcasts.get(id);
  if (!b || b.status !== 'scheduled') return null;
  const claimed = db.broadcasts.update(id, { status: 'sending', sent_at: now });
  if (claimed.apps.includes('admin') && !claimed.user_ids) {
    require('./adminNotifications').notify({ type: 'system', priority: 'info', title: claimed.title, message: claimed.body, action_url: claimed.url, key: `broadcast:${id}`, quiet: true }, now);
  }
  const { subs, devices } = targets(claimed);
  db.broadcasts.update(id, { push_targets: subs.length + devices.length });
  await db.flush();
  const push = require('../push');
  const langOf = (userId) => (db.users.get(userId)?.lang === 'ar' ? 'ar' : 'en');
  let pushed = 0;
  for (const lang of ['ar', 'en']) {
    for (const app of claimed.apps) {
      // Each device gets it once, from the first chosen app it is registered for
      const mine = (d) => langOf(d.user_id) === lang && claimed.apps.find((a) => appsOf(d).includes(a)) === app;
      pushed += await push.deliver({ subs: subs.filter(mine), devices: devices.filter(mine) }, {
        title: lang === 'ar' ? claimed.title_ar : claimed.title, body: lang === 'ar' ? claimed.body_ar : claimed.body, url: claimed.url || APPS[app].url, tag: `bc-${id}`
      });
    }
  }
  return db.broadcasts.update(id, { status: 'sent', pushed, finished_at: Date.now() });
}

/** Every minute: send what is due. One cut off by a restart is reported, not repeated. */
async function tick(now = Date.now()) {
  for (const b of db.broadcasts.peek((x) => x.status === 'sending' && now - x.sent_at > STUCK_AFTER)) db.broadcasts.update(b.id, { status: 'interrupted' });
  let sent = 0;
  for (const b of db.broadcasts.all((x) => x.status === 'scheduled' && (x.send_at || 0) <= now)) { if (await deliver(b.id, now)) sent++; }
  return sent;
}

/** Cancel a scheduled one, or take a sent one out of the inboxes (a push already on a phone cannot be called back). */
function remove(id) {
  const b = db.broadcasts.get(id);
  if (!b) throw httpError(404, 'Notification not found');
  if (b.status === 'cancelled' || b.status === 'withdrawn') return adminView(b);
  if (b.status === 'sending') throw httpError(409, 'It is being sent now. Try again in a minute');
  if (b.status !== 'scheduled') require('./adminNotifications').resolve(`broadcast:${id}`);
  return adminView(db.broadcasts.update(id, { status: b.status === 'scheduled' ? 'cancelled' : 'withdrawn' }));
}

const adminView = (b) => ({ id: b.id, apps: b.apps, title: b.title, title_ar: b.title_ar, body: b.body, body_ar: b.body_ar, url: b.url, lang: b.lang, email: b.email, status: b.status, send_at: b.send_at, sent_at: b.sent_at, created_at: b.created_at, by: b.created_by_name, pushed: b.pushed, push_targets: b.push_targets });
function adminList() {
  const devices = [...db.push_subs.peek(), ...db.devices.peek()];
  return {
    apps: Object.entries(APPS).map(([id, a]) => {
      const people = new Set(accounts(id).map((u) => u.id));
      return { id, name: a.name, url: a.url, accounts: people.size, phones: devices.filter((d) => people.has(d.user_id) && appsOf(d).includes(id)).length };
    }),
    items: db.broadcasts.peek().sort((a, b) => b.created_at - a.created_at).slice(0, 100).map(adminView)
  };
}

module.exports = { APPS, appOfUrl, appsOf, record, inbox, markRead, forgetUser, prune, create, deliver, tick, remove, adminList };
