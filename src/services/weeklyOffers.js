// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * The weekly offers message: this week's trending products and today's discounts, in the app and by email.
 *
 *  - Off until an admin switches it on (Admin → Shipping hub → Weekly offers) and chooses the day and hour (Malta time).
 *  - App: every active customer who did not turn weekly offers off gets the bell, and a push where they allowed notifications.
 *  - Email: only customers who asked for it (`weekly_offers === true`), with an unsubscribe link and the header mail apps use.
 *  - Prices are the ones each customer would see now, for their country and currency. A discount comes from the shop's own deals
 *    (services/deals.js), so nothing is invented and nothing is sold under its cost.
 * Each customer gets one message per week: the attempt is saved before anything is sent.
 */
const crypto = require('crypto');
const db = require('../db');
const { httpError } = require('../auth');
const { config } = require('../config');

const SETTINGS = 'set_weekly_offers';
const DEFAULTS = { on: false, push: true, email: true, day: 5, hour: 17 };
const TZ = 'Europe/Malta'; const BATCH = 100; const OPEN_HOURS = 12;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const base = () => config.publicBaseUrl.replace(/\/$/, '');

function settings() { const s = db.settings.get(SETTINGS) || {}; return Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, s[k] ?? DEFAULTS[k]])); }
function saveSettings(b) {
  const src = b && typeof b === 'object' ? b : {}; const next = settings();
  for (const k of ['on', 'push', 'email']) if (src[k] !== undefined) { if (typeof src[k] !== 'boolean') throw httpError(400, 'Choose on or off'); next[k] = src[k]; }
  for (const [k, max] of [['day', 6], ['hour', 23]]) if (src[k] !== undefined) { const n = Number(src[k]); if (!Number.isInteger(n) || n < 0 || n > max) throw httpError(400, 'Choose a day and an hour'); next[k] = n; }
  if (next.on && !next.push && !next.email) throw httpError(400, 'Choose the app, the email or both');
  if (db.settings.get(SETTINGS)) db.settings.update(SETTINGS, next); else db.settings.insert({ id: SETTINGS, ...next });
  return adminView();
}
const local = (now) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value])); return { day: WEEKDAYS.indexOf(p.weekday), hour: Number(p.hour) }; };
/** The week this moment belongs to while sending is open: from the chosen hour, for half a day at most, never past midnight. */
function openWeek(now = Date.now(), s = settings()) {
  const t = local(now); if (!s.on || t.day !== s.day || t.hour < s.hour || t.hour >= s.hour + OPEN_HOURS) return null;
  return new Date(require('./weeklyCatalogue').weekStart(now)).toISOString().slice(0, 10);
}

/** The product ids of this message: up to 4 discounted, then trending, 6 in all. */
function choose() {
  const deals = require('./deals').current()?.items || []; const top = [...deals].sort((a, b) => b.pct - a.pct).slice(0, 4).map((x) => x.id);
  return [...new Set([...top, ...deals.map((x) => x.id), ...require('./trends').winners(20).map((x) => x.id)])].slice(0, 24);
}
/** The message for one reader, or null when nothing can be delivered to them. */
function compose(user, ids = choose()) {
  if (!ids.length) return null;
  const p = require('./weeklyCatalogue').readerPreferences(user);
  const found = new Map(require('./catalog').browse({ ids, limit: 100, country: p.country }).items.map((x) => [x.id, x]));
  const list = ids.map((id) => found.get(id)).filter((x) => x && x.skus.some((s) => s.in_stock) && !(x.no_delivery || []).includes(p.country)).sort((a, b) => (b.deal ? 1 : 0) - (a.deal ? 1 : 0)).slice(0, 6);
  if (!list.length) return null;
  const show = (x, n) => { const own = String(x.currency || config.currency).toUpperCase() === config.currency.toUpperCase(); return new Intl.NumberFormat('en-GB', { style: 'currency', currency: own ? p.currency : String(x.currency).toUpperCase() }).format(n * (own ? p.rate : 1)); };
  const card = (ar) => list.map((x) => ({ title: ar && x.title_ar ? x.title_ar : x.title, image: x.images?.[0], url: `${base()}/p/${encodeURIComponent(x.id)}`, price: `${show(x, x.min_price)}${x.deal ? ` · −${x.deal.pct}%` : ''}` }));
  const most = Math.max(0, ...list.map((x) => x.deal?.pct || 0)); const trending = list.filter((x) => !x.deal).length;
  return { most, count: list.length, language: p.language, en: card(false), ar: card(true),
    title: most ? `Up to ${most}% off today, and what is trending` : 'Trending at Kinan this week', title_ar: most ? `خصومات حتى ${most}% اليوم، والأكثر رواجًا` : 'الأكثر رواجًا في Kinan هذا الأسبوع',
    line: most ? `The discounts end at midnight, Malta time.${trending ? ' The other products are trending now.' : ''}` : 'Trending products, chosen from what shoppers view and order and from supplier demand.',
    line_ar: most ? `تنتهي الخصومات عند منتصف الليل بتوقيت مالطا.${trending ? ' أما بقية المنتجات فهي رائجة الآن.' : ''}` : 'منتجات رائجة اخترناها بحسب المشاهدات والطلبات والإقبال لدى الموردين.' };
}

// ------------------------------------------------------------------ choice of the customer
/** One secret link per customer, made when first needed. */
function linkOf(user) {
  let t = db.users.get(user.id)?.offers_token;
  if (!t) { t = crypto.randomBytes(24).toString('base64url'); db.users.update(user.id, { offers_token: t }); }
  return `${base()}/api/offers/stop?u=${encodeURIComponent(user.id)}&t=${t}`;
}
function byLink(u, t) {
  const user = /^usr_[\w-]{1,60}$/.test(String(u)) ? db.users.get(String(u)) : null; const a = Buffer.from(String(t || '')); const b = Buffer.from(user?.offers_token || '');
  if (!b.length || a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw httpError(404, 'This link is not valid');
  return user;
}
const preference = (user) => ({ email: db.users.get(user.id)?.weekly_offers === true, app: db.users.get(user.id)?.weekly_offers_app !== false });
function setPreference(user, b = {}) {
  const patch = {};
  for (const [k, field] of [['email', 'weekly_offers'], ['app', 'weekly_offers_app']]) if (b[k] !== undefined) { if (typeof b[k] !== 'boolean') throw httpError(400, 'Choose on or off'); patch[field] = b[k]; }
  if (!Object.keys(patch).length) throw httpError(400, 'Choose on or off');
  db.users.update(user.id, { ...patch, ...(patch.weekly_offers ? { weekly_offers_at: Date.now() } : {}) });
  return preference(user);
}

// ------------------------------------------------------------------ sending
function email(user, m, week, test = false) {
  const stop = linkOf(user); const url = `${base()}/#/deals`; const tag = test ? ['[Test] ', '[اختبار] '] : ['', ''];
  return require('../mailer').send({ to: user.email, key: test ? undefined : `offers:${week}:${user.id}`, kind: 'weekly_offers', desk: 'shop', app: 'shop', lang: m.language,
    headers: { 'List-Unsubscribe': `<${stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }, unsubscribe: { url: stop, en: 'Stop weekly offers', ar: 'إيقاف العروض الأسبوعية' },
    subject: tag[0] + m.title, title: m.title, preview: m.line, lines: [m.line], products: m.en, button: { text: 'See all offers', url },
    ar: { subject: tag[1] + m.title_ar, title: m.title_ar, preview: m.line_ar, lines: [m.line_ar], products: m.ar, button: { text: 'عرض كل العروض', url } } });
}
const app = (user, m, week) => require('../push').toUser(user.id, { title: m.title, body: m.line, url: '/#/deals', app: 'shop', tag: `offers-${week}`, ar: { title: m.title_ar, body: m.line_ar } });
const byMail = (u) => u.weekly_offers === true && Boolean(u.email) && !u.email.endsWith('.invalid');
const buyer = (u) => u.role === 'buyer' && u.status === 'active';

let running = false;
async function tick(now = Date.now()) {
  const s = settings(); const week = openWeek(now, s);
  if (!week || running) return 0;
  running = true; let n = 0;
  try {
    const ids = choose(); if (!ids.length) return 0;
    const mail = s.email && require('../mailer').enabled();
    const next = db.users.peek((u) => buyer(u) && u.weekly_offers_week !== week && ((s.push && u.weekly_offers_app !== false) || (mail && byMail(u)))).slice(0, BATCH).map((u) => u.id);
    for (const id of next) {
      const u = db.users.get(id); if (!u || !buyer(u) || u.weekly_offers_week === week) continue;
      db.users.update(id, { weekly_offers_week: week }); await db.flush(); // saved first: a restart never sends it twice
      try {
        const m = compose(u, ids); if (!m) continue;
        if (s.push && u.weekly_offers_app !== false) app(u, m, week);
        if (mail && byMail(u)) await email(u, m, week);
        n += 1;
      } catch (e) { console.warn('[weekly offers]', e.message); }
    }
    return n;
  } finally { running = false; }
}
/** One example to the admin's own address and phone. */
async function test(user) {
  const m = compose(user); if (!m) throw httpError(409, 'There are no deals or trending products to send yet');
  app(user, m, 'test'); const r = user.email ? await email(user, m, null, true) : null;
  return { to: user.email, status: r?.status || 'not_sent' };
}
function adminView() {
  const all = db.users.peek(buyer); const m = compose({});
  return { settings: settings(), customers: all.length, app: all.filter((u) => u.weekly_offers_app !== false).length, email: all.filter(byMail).length, mail_ready: require('../mailer').enabled(), preview: m && { title: m.title, title_ar: m.title_ar, line: m.line, line_ar: m.line_ar, products: m.en.map((x, i) => ({ ...x, title_ar: m.ar[i].title })) } };
}

module.exports = { settings, saveSettings, openWeek, choose, compose, linkOf, byLink, preference, setPreference, tick, test, adminView };
