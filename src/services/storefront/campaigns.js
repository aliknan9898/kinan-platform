// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Sale campaigns (Black Friday, Cyber Monday…): for a few days the daily deals get bigger, more products and deeper
 * discounts (still above cost), the shop shows a banner with a countdown, and shoppers who allowed notifications get one
 * message when the sale opens. A week before, the shop shows a "starts in" teaser.
 *   CAMPAIGNS_JSON  optional list to replace the built-in one: [{ id, name, name_ar, start, end, count, max_pct, min_margin }]
 *                   start/end are Malta times "YYYY-MM-DDTHH:MM".
 * Admin → Deals & sales can add more campaigns (kept in settings `campaigns_admin`) and delete those; the built-in
 * or env list is read-only there.
 */
const db = require('../../db');

const TZ = 'Europe/Malta';
const BUILT_IN = [
  { id: 'blackfriday2026', name: 'Black Friday', name_ar: 'الجمعة السوداء', start: '2026-11-27T00:00', end: '2026-12-01T00:00', count: 40, max_pct: 35, min_margin: 1.15, teaser_days: 7 }
];

/** "YYYY-MM-DDTHH:MM" in Malta → epoch ms (Malta is UTC+1 in winter, UTC+2 in summer). */
function maltaTime(s) {
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return NaN;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return guess - (shown - guess);
}

const ADMIN_ID = 'campaigns_admin';
const httpError = (status, message) => Object.assign(new Error(message), { status });
const custom = () => (db.settings.get(ADMIN_ID)?.list || []);

function all() {
  let list = BUILT_IN;
  try { if (process.env.CAMPAIGNS_JSON) list = JSON.parse(process.env.CAMPAIGNS_JSON); } catch { list = BUILT_IN; }
  list = [...(Array.isArray(list) ? list : []), ...custom().map((c) => ({ ...c, admin: true }))];
  return list.map((c) => ({
    id: String(c.id), name: String(c.name || 'Sale'), name_ar: String(c.name_ar || c.name || 'تخفيضات'),
    starts: maltaTime(c.start), ends: maltaTime(c.end),
    count: Math.min(80, Math.max(1, Number(c.count) || 40)), max_pct: Math.min(60, Math.max(5, Number(c.max_pct) || 30)),
    min_margin: Math.max(1.05, Number(c.min_margin) || 1.15), teaser_days: Math.max(0, Number(c.teaser_days ?? 7)),
    start: c.start, end: c.end, admin: Boolean(c.admin)
  })).filter((c) => c.starts < c.ends);
}

/** Admin → Deals & sales: every campaign with its state. */
function adminList(now = Date.now()) {
  return all().map((c) => ({ id: c.id, name: c.name, name_ar: c.name_ar, start: c.start, end: c.end, starts: c.starts, ends: c.ends, count: c.count, max_pct: c.max_pct, min_margin: c.min_margin, teaser_days: c.teaser_days, editable: c.admin, state: now >= c.ends ? 'ended' : now >= c.starts ? 'live' : now >= c.starts - c.teaser_days * 86400e3 ? 'teaser' : 'planned' }))
    .sort((a, b) => a.starts - b.starts);
}

/** A new sale from Admin. Dates are Malta "YYYY-MM-DDTHH:MM"; it may not overlap another sale. */
function create(b = {}, now = Date.now()) {
  const name = String(b.name || '').trim().slice(0, 40);
  const nameAr = String(b.name_ar || '').trim().slice(0, 40);
  if (!name) throw httpError(400, 'Name the sale');
  const start = String(b.start || '').slice(0, 16); const end = String(b.end || '').slice(0, 16);
  const starts = maltaTime(start); const ends = maltaTime(end);
  if (!Number.isFinite(starts) || !Number.isFinite(ends)) throw httpError(400, 'Start and end: date and time');
  if (ends <= starts) throw httpError(400, 'The sale must end after it starts');
  if (ends <= now) throw httpError(400, 'This sale would already be over');
  if (ends - starts > 31 * 86400e3) throw httpError(400, 'A sale can last 31 days at most');
  const count = Number(b.count ?? 30); const maxPct = Number(b.max_pct ?? 30);
  if (!(Number.isInteger(count) && count >= 1 && count <= 80)) throw httpError(400, 'Deals per day: 1 to 80');
  if (!(maxPct >= 10 && maxPct <= 60)) throw httpError(400, 'Biggest discount: 10% to 60%');
  const teaser = Number(b.teaser_days ?? 3);
  if (!(Number.isInteger(teaser) && teaser >= 0 && teaser <= 14)) throw httpError(400, 'Teaser: 0 to 14 days before');
  const clash = all().find((c) => c.starts < ends && starts < c.ends);
  if (clash) throw httpError(409, `It overlaps “${clash.name}”`);
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'sale';
  let id = `${base}${start.slice(0, 4)}`; for (let i = 2; all().some((c) => c.id === id); i++) id = `${base}${start.slice(0, 4)}_${i}`;
  const c = { id, name, name_ar: nameAr || name, start, end, count, max_pct: Math.round(maxPct), min_margin: 1.15, teaser_days: teaser, created_at: now };
  const list = [...custom(), c];
  if (db.settings.get(ADMIN_ID)) db.settings.update(ADMIN_ID, { list }); else db.settings.insert({ id: ADMIN_ID, list });
  console.log(`[campaigns] added ${name} ${start} → ${end}`);
  return c;
}

/** Delete a sale added from Admin (the built-in ones cannot be deleted here). */
function remove(id) {
  const list = custom();
  if (!list.some((c) => c.id === id)) throw httpError(404, 'Only a sale added here can be deleted');
  db.settings.update(ADMIN_ID, { list: list.filter((c) => c.id !== id) });
  console.log(`[campaigns] deleted ${id}`);
  return { deleted: id };
}

/** The campaign running now (or null). */
function active(now = Date.now()) { return all().find((c) => now >= c.starts && now < c.ends) || null; }
/** The next campaign whose teaser is showing (or null). */
function upcoming(now = Date.now()) { return all().filter((c) => now < c.starts && now >= c.starts - c.teaser_days * 86400e3).sort((a, b) => a.starts - b.starts)[0] || null; }

/** For the shop: the live sale or the one about to start. */
function publicInfo(now = Date.now()) {
  const c = active(now) || upcoming(now);
  if (!c) return null;
  return { id: c.id, name: c.name, name_ar: c.name_ar, starts: c.starts, ends: c.ends, live: now >= c.starts, max_pct: c.max_pct };
}

/** Once per campaign, when it opens: a notification to every shopper who allowed them. */
function announce(c) {
  const id = `campaign_${c.id}`;
  if (db.settings.get(id)) return 0;
  db.settings.insert({ id, announced_at: Date.now() });
  const push = require('../../push');
  const users = [...new Set(db.push_subs.all().map((s) => s.user_id))];
  for (const u of users) {
    try {
      push.toUser(u, {
        title: `🖤 ${c.name} is on at Kinan`, body: `Up to ${c.max_pct}% off — new deals every day until ${new Date(c.ends - 1).toLocaleDateString('en-GB', { timeZone: TZ, day: 'numeric', month: 'long' })}.`,
        url: '/#/deals', tag: id, ar: { title: `🖤 ${c.name_ar} بدأت في Kinan`, body: `خصومات حتى ${c.max_pct}٪، وعروض جديدة كل يوم.` }
      });
    } catch { /* one bad subscription must not stop the rest */ }
  }
  console.log(`[campaigns] ${c.name}: announced to ${users.length} shopper(s)`);
  return users.length;
}

module.exports = { all, active, upcoming, publicInfo, announce, maltaTime, adminList, create, remove };
