// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* API partners and their keys (managed by KINAN admins). A partner owns one organisation and store in the existing
   partner engine, so its orders, catalogue prices and webhooks run on the code that already serves /api/partner/v1. */
'use strict';
const net = require('net');
const db = require('../../db');
const pg = require('../pg');
const kc = require('../crypto');
const store = require('../../partner/store');
const configs = require('./configs');
const { fail, invalid, notFound } = require('../errors');

const SCOPES = ['products:read', 'products:import', 'warehouse:read', 'warehouse:write', 'orders:read', 'orders:create', 'shipping:quote', 'shipping:create', 'reels:read', 'reels:write', 'wallet:read', 'webhooks:manage'];
const liveEnabled = () => process.env.PUBLIC_API_LIVE_ENABLED === '1';
const envName = (env) => (env === 'live' ? 'production' : 'sandbox');
const J = JSON.stringify;
const text = (field, v, min, max) => { const s = String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim(); if (s.length < min || s.length > max) throw invalid(field, `${min} to ${max} characters`); return s; };
const int = (field, v, min, max) => { if (!Number.isInteger(v) || v < min || v > max) throw invalid(field, `Whole number from ${min} to ${max}`); return v; };

// ---------- partners ----------
const partnerView = (p) => ({ id: p.id, name: p.name, contact_email: p.contact_email, country: p.country, notes: p.notes, status: p.status, store_id: p.store_id, suite_code: p.suite_code, markup_pct: p.markup_pct === null ? null : Number(p.markup_pct), created_at: p.created_at });
function partnerFields(b) {
  const f = {};
  if (b.name !== undefined) f.name = text('name', b.name, 2, 120);
  if (b.contact_email !== undefined) { f.contact_email = b.contact_email ? text('contact_email', b.contact_email, 5, 160) : null; if (f.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.contact_email)) throw invalid('contact_email', 'Not a valid e-mail address'); }
  if (b.country !== undefined) { f.country = b.country ? String(b.country).toUpperCase() : null; if (f.country && !configs.ISO.has(f.country)) throw invalid('country', 'ISO country code'); }
  if (b.notes !== undefined) f.notes = text('notes', b.notes, 0, 600);
  if (b.markup_pct !== undefined) { f.markup_pct = b.markup_pct === null || b.markup_pct === '' ? null : Number(b.markup_pct); if (f.markup_pct !== null && !(f.markup_pct >= 0 && f.markup_pct <= 500)) throw invalid('markup_pct', '0 to 500'); }
  if (b.status !== undefined) { if (!['active', 'suspended'].includes(b.status)) throw invalid('status', 'active or suspended'); f.status = b.status; }
  return f;
}
/** The partner's welcome email with the developer guide (PDF). Keys are never emailed: the admin hands them over. */
function welcome(p) {
  if (!p.contact_email) return;
  try {
    const site = String(require('../../config').config.publicBaseUrl || 'https://kinan.shop').replace(/\/$/, '');
    const mailer = require('../../mailer'); const lang = mailer.langOf(p.contact_email) || 'en'; const box = (label) => ({ label, value: p.suite_code });
    const attachments = require('../../services/system/welcomeDocs').guides('api', lang);
    mailer.send({ to: p.contact_email, key: `api-welcome:${p.id}`, desk: 'api', kind: 'account', app: 'api', lang, attachments, highlight: box('Warehouse suite code'),
      subject: 'Your KINAN API account is open', title: 'Your KINAN API account is open',
      lines: [`${p.name} can now use the KINAN API.`, 'The attached guide shows the full cycle, from importing a product to tracking a shipment.', `Interactive documentation: ${site}/api/docs`, 'KINAN gives you your API key and secret separately. Never send them by email.'],
      ar: { highlight: box('رمز المستودع'), subject: 'فُتح حسابك في KINAN API', title: 'فُتح حسابك في KINAN API', lines: [`يمكن لـ ${p.name} الآن استخدام KINAN API.`, 'يشرح الدليل المرفق الدورة كاملة، من استيراد المنتج حتى تتبّع الشحنة.', `التوثيق التفاعلي: ${site}/api/docs`, 'تسلّمك KINAN المفتاح والسر بشكل منفصل. لا ترسلهما بالبريد أبدًا.'] }
    });
  } catch (e) { console.error('[api] welcome email', e.message); }
}
/** One ID everywhere: a contact who already has a Kinan ID uses it as the suite code (a second partner of theirs gets its own). */
async function suiteFor(email) {
  const id = email && db.users.find((u) => u.email === String(email).toLowerCase() && u.kinan_id)?.kinan_id;
  return id && !(await pg.one('SELECT id FROM api_partners WHERE suite_code = $1', [id])) ? id : `KN${kc.random(6).toUpperCase()}`;
}
async function createPartner(b, by) {
  const f = partnerFields(b); if (!f.name) throw invalid('name', 'Required', 'required');
  const org = store.createOrg({ name: f.name, contact_email: f.contact_email, notes: 'Public API partner' }, by);
  const st = store.createStore(org.id, { name: f.name, platform: 'public-api', markets: store.MARKETS }, by);
  const row = await pg.one(`INSERT INTO api_partners (id, name, contact_email, country, notes, org_id, store_id, suite_code, markup_pct, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [kc.id('apt'), f.name, f.contact_email || null, f.country || null, f.notes || null, org.id, st.id, await suiteFor(f.contact_email), f.markup_pct ?? null, by?.id || null]);
  welcome(row);
  return partnerView(row);
}
async function updatePartner(id, b) {
  const f = partnerFields(b); const keys = Object.keys(f); if (!keys.length) throw invalid('body', 'Nothing to change');
  const row = await pg.one(`UPDATE api_partners SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1 AND status <> 'deleted' RETURNING *`, [id, ...keys.map((k) => f[k])]);
  if (!row) throw notFound('Partner');
  cache.clear();
  return partnerView(row);
}
/** Deleting closes access for good and wipes the keys' secrets; orders, wallet entries and logs stay for the books. */
async function deletePartner(id) {
  await pg.tx(async (c) => {
    const r = await c.query(`UPDATE api_partners SET status = 'deleted', updated_at = now() WHERE id = $1 AND status <> 'deleted'`, [id]);
    if (!r.rowCount) throw notFound('Partner');
    await c.query(`UPDATE api_keys SET status = 'deleted', secret_enc = NULL, updated_at = now() WHERE partner_id = $1`, [id]);
  });
  cache.clear();
  return { deleted: true };
}

// ---------- keys ----------
const keyView = (k) => ({ id: k.id, partner_id: k.partner_id, environment: envName(k.env), label: k.label, prefix: k.key_prefix, scopes: k.scopes, status: k.status, rate_per_min: k.rate_per_min, daily_quota: k.daily_quota, ip_allowlist: k.ip_allowlist, expires_at: k.expires_at, last_used_at: k.last_used_at, secret_rotated_at: k.secret_rotated_at, created_at: k.created_at });
function normIps(v) {
  const list = (Array.isArray(v) ? v : String(v || '').split(/[\s,]+/)).map((x) => String(x).trim()).filter(Boolean);
  if (list.length > 50) throw invalid('ip_allowlist', 'At most 50 addresses');
  for (const x of list) { const [ip, bits, extra] = x.split('/'); const fam = net.isIP(ip); if (!fam || extra !== undefined || (bits !== undefined && !(/^\d{1,3}$/.test(bits) && Number(bits) <= (fam === 4 ? 32 : 128)))) throw invalid('ip_allowlist', `"${x.slice(0, 60)}" is not an IP address or CIDR range`); }
  return [...new Set(list)];
}
function ipAllowed(list, ip) {
  if (!list.length) return true;
  const plain = String(ip || '').replace(/^::ffff:(?=\d+\.)/i, ''); const fam = net.isIP(plain); if (!fam) return false;
  const bl = new net.BlockList();
  for (const x of list) { const [a, bits] = x.split('/'); const t = net.isIP(a) === 4 ? 'ipv4' : 'ipv6'; if (bits === undefined) bl.addAddress(a, t); else bl.addSubnet(a, Number(bits), t); }
  return bl.check(plain, fam === 4 ? 'ipv4' : 'ipv6');
}
function keyFields(b) {
  const f = {};
  if (b.label !== undefined) f.label = text('label', b.label, 0, 60);
  if (b.scopes !== undefined) { if (!Array.isArray(b.scopes) || !b.scopes.length || b.scopes.some((s) => !SCOPES.includes(s))) throw invalid('scopes', `Choose from: ${SCOPES.join(', ')}`); f.scopes = J([...new Set(b.scopes)]); }
  if (b.rate_per_min !== undefined) f.rate_per_min = int('rate_per_min', b.rate_per_min, 1, 100000);
  if (b.daily_quota !== undefined) f.daily_quota = int('daily_quota', b.daily_quota, 1, 1e8);
  if (b.ip_allowlist !== undefined) f.ip_allowlist = J(normIps(b.ip_allowlist));
  if (b.expires_at !== undefined) { f.expires_at = b.expires_at ? new Date(b.expires_at) : null; if (f.expires_at && !(f.expires_at > new Date())) throw invalid('expires_at', 'A future date'); }
  if (b.status !== undefined) { if (!['active', 'suspended'].includes(b.status)) throw invalid('status', 'active or suspended'); f.status = b.status; }
  return f;
}
async function createKey(partnerId, b, by) {
  const env = b.environment === 'production' ? 'live' : b.environment === undefined || b.environment === 'sandbox' ? 'sandbox' : null;
  if (!env) throw invalid('environment', 'sandbox or production');
  if (env === 'live' && !liveEnabled()) throw fail(403, 'PRODUCTION_LOCKED', 'Production keys are switched off', 'They open when the owner sets PUBLIC_API_LIVE_ENABLED=1.');
  const p = await pg.one(`SELECT id FROM api_partners WHERE id = $1 AND status = 'active'`, [partnerId]); if (!p) throw notFound('Active partner');
  const lim = await configs.get('limits');
  const f = { label: '', scopes: J(SCOPES), rate_per_min: lim.default_rate_per_min, daily_quota: lim.default_daily_quota, ip_allowlist: '[]', expires_at: null, ...keyFields({ ...b, status: undefined }) };
  const id = kc.id('apk'); const key = kc.newKey(env); const secret = kc.newSecret();
  const row = await pg.one(`INSERT INTO api_keys (id, partner_id, env, label, key_prefix, key_hash, secret_enc, scopes, rate_per_min, daily_quota, ip_allowlist, expires_at, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
    [id, partnerId, env, f.label, key.slice(0, 14), kc.sha256(key), J(kc.encryptSecret(env, id, secret)), f.scopes, f.rate_per_min, f.daily_quota, f.ip_allowlist, f.expires_at, by?.id || null]);
  return { ...keyView(row), api_key: key, api_secret: secret, note: 'Copy both now: they are not shown again.' };
}
async function updateKey(id, b) {
  const f = keyFields(b); const names = Object.keys(f); if (!names.length) throw invalid('body', 'Nothing to change');
  const row = await pg.one(`UPDATE api_keys SET ${names.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1 AND status <> 'deleted' RETURNING *`, [id, ...names.map((k) => f[k])]);
  if (!row) throw notFound('Key');
  cache.clear(); return keyView(row);
}
async function deleteKey(id) {
  const row = await pg.one(`UPDATE api_keys SET status = 'deleted', secret_enc = NULL, updated_at = now() WHERE id = $1 AND status <> 'deleted' RETURNING id`, [id]);
  if (!row) throw notFound('Key'); cache.clear(); return { deleted: true };
}
async function rotateSecret(id) {
  const k = await pg.one(`SELECT id, env FROM api_keys WHERE id = $1 AND status <> 'deleted'`, [id]); if (!k) throw notFound('Key');
  const secret = kc.newSecret();
  const row = await pg.one(`UPDATE api_keys SET secret_enc = $2, secret_rotated_at = now(), updated_at = now() WHERE id = $1 AND status <> 'deleted' RETURNING *`, [id, J(kc.encryptSecret(k.env, id, secret))]);
  if (!row) throw notFound('Key');
  cache.clear(); return { ...keyView(row), api_secret: secret, note: 'The old secret stopped working. Copy the new one now: it is not shown again.' };
}

// ---------- lookup on every request ----------
const cache = new Map(); // key hash → { row, at }; five seconds, so a suspension reaches other processes quickly
async function find(rawKey, consoleId = null) {
  if (!consoleId && !kc.KEY_RE.test(String(rawKey || ''))) return null;
  const hash = consoleId || kc.sha256(rawKey); let hit = cache.get(hash);
  if (!hit || Date.now() - hit.at > 5000) {
    const row = await pg.one(`SELECT k.*, p.status AS partner_status, p.name AS partner_name, p.org_id, p.store_id, p.suite_code, p.markup_pct FROM api_keys k JOIN api_partners p ON p.id = k.partner_id WHERE k.${consoleId ? 'id' : 'key_hash'} = $1`, [hash]);
    if (!row) return null;
    if (cache.size > 5000) cache.clear();
    hit = { row, at: Date.now() }; cache.set(hash, hit);
    if (!row.last_used_at || Date.now() - new Date(row.last_used_at) > 60e3) await pg.q('UPDATE api_keys SET last_used_at = now() WHERE id = $1', [row.id]);
  }
  return hit.row;
}
/** The request context every service works with. `store` is what the partner engine expects. */
async function context(k) {
  const st = db.partner_stores.get(k.store_id);
  if (!st) throw fail(503, 'TEMPORARILY_UNAVAILABLE', 'Partner store is not available');
  const pricing = await configs.get('pricing');
  const markup = k.markup_pct === null ? pricing.product_markup_pct : Number(k.markup_pct);
  return { env: k.env, key: { id: k.id, scopes: k.scopes, label: k.label }, partner: { id: k.partner_id, name: k.partner_name, suite_code: k.suite_code }, markup_pct: markup, store: { ...st, price_list: { version: 1, currency: 'EUR', markup_pct: markup } } };
}
/** Context for background work and admin actions on a partner's records. */
async function contextFor(partnerId, env) {
  const p = await pg.one('SELECT id AS partner_id, name AS partner_name, store_id, suite_code, markup_pct FROM api_partners WHERE id = $1', [partnerId]);
  if (!p) throw notFound('Partner');
  return context({ ...p, env, id: null, scopes: SCOPES, label: 'kinan' });
}

async function overview() {
  const partners = (await pg.q(`SELECT * FROM api_partners WHERE status <> 'deleted' ORDER BY created_at DESC LIMIT 500`)).rows;
  const keys = (await pg.q(`SELECT k.*, COALESCE(u.requests, 0)::int AS today FROM api_keys k LEFT JOIN api_usage_daily u ON u.key_id = k.id AND u.day = (now() AT TIME ZONE 'UTC')::date WHERE k.status <> 'deleted' ORDER BY k.created_at`)).rows;
  return { scopes: SCOPES, live_enabled: liveEnabled(), partners: partners.map((p) => ({ ...partnerView(p), keys: keys.filter((k) => k.partner_id === p.id).map((k) => ({ ...keyView(k), requests_today: k.today })) })) };
}
module.exports = { SCOPES, liveEnabled, envName, createPartner, updatePartner, deletePartner, createKey, updateKey, deleteKey, rotateSecret, find, context, contextFor, ipAllowed, overview, _cache: cache };
