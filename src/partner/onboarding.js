// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Partner self-service onboarding: any shop, app or website applies on /partners; a KINAN admin approves or rejects;
 * on approval the partner gets an email with a one-time link that shows its API keys once.
 *
 *   apply(form)            → application 'pending' (+ confirmation email, + admin email)
 *   approve(id, opts, by)  → organisation + store + sandbox key (+ live key when production is on) + one-time link
 *   reject(id, reason, by) → 'rejected' (+ email)
 *   reveal(token)          → the keys, once; the encrypted copy is deleted the moment it is shown or after 7 days
 *
 * Keys are never stored in clear: the store keeps a SHA-256 hash (store.js); the copy for the link is AES-256-GCM
 * encrypted with the partner secret until it is revealed. */
'use strict';
const crypto = require('crypto');
const db = require('../db');
const { httpError } = require('../auth');
const store = require('./store');

const PLATFORMS = ['shopify', 'woocommerce', 'wix', 'magento', 'prestashop', 'bigcommerce', 'opencart', 'salla', 'zid', 'website', 'mobile_app', 'marketplace', 'other'];
const REVEAL_DAYS = 7;
const clean = (s, max = 120) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const site = () => String(require('../config').config.publicBaseUrl || 'https://kinan.shop').replace(/\/$/, '');
/** The partner guide (PDF) for the approval email; the email still goes out when the file cannot be read. */
const guide = (lang) => { try { return require('../services/system/welcomeDocs').guides('partner', lang); } catch (e) { console.error('[partner] guide', e.message); return undefined; } };
const mail = (o) => { try { return require('../mailer').send(o); } catch { return null; } };

function validUrl(u) {
  try { const x = new URL(String(u).trim()); return ['https:', 'http:'].includes(x.protocol) && x.hostname.includes('.') && !x.username && !x.password ? x.origin + x.pathname.replace(/\/$/, '') : null; } catch { return null; }
}

/** A shop, app or website asks to sell KINAN products. Public, rate-limited by the route. */
function apply(b = {}) {
  if (b.website_confirm) throw httpError(400, 'Invalid form'); // honeypot field, hidden from people
  const errors = {};
  const business = clean(b.business_name, 120); if (business.length < 2) errors.business_name = 'Enter your business name';
  const website = validUrl(b.website); if (!website) errors.website = 'Enter your shop or app address (https://…)';
  const platform = PLATFORMS.includes(b.platform) ? b.platform : null; if (!platform) errors.platform = 'Choose your platform';
  const contact = clean(b.contact_name, 80); if (contact.length < 2) errors.contact_name = 'Enter your name';
  const email = String(b.email || '').trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Enter a valid email';
  const country = String(b.country || '').trim().toUpperCase(); if (!require('../countries').isMarket(country)) errors.country = 'Choose your country';
  const markets = [...new Set((Array.isArray(b.markets) ? b.markets : String(b.markets || '').split(',')).map((x) => String(x).trim().toUpperCase()).filter((x) => store.MARKETS.includes(x)))];
  if (!markets.length) errors.markets = `Choose where you sell (${store.MARKETS.join(', ')})`;
  if (b.accept !== true) errors.accept = 'Accept the partner terms';
  if (Object.keys(errors).length) throw Object.assign(httpError(400, Object.values(errors)[0]), { details: { errors } });
  if (db.partner_applications.find((a) => a.email === email && a.status === 'pending')) throw httpError(409, 'We already have your application — we will email you after the review');
  const a = db.partner_applications.insert({ status: 'pending', business_name: business, website, platform, contact_name: contact, email, country, markets, phone: clean(b.phone, 30), message: clean(b.message, 1000), lang: b.lang === 'ar' ? 'ar' : 'en' });
  mail({ to: email, key: `papply:${a.id}`, desk: 'api', kind: 'seller', app: 'api', lang: a.lang, subject: 'KINAN Partner API: application received', title: 'We received your application',
    lines: [`Thank you, ${contact}. We review applications within 2 working days.`, 'When it is approved you get an email with a one-time link to your API keys.'],
    ar: { subject: 'واجهة شركاء KINAN: وصل طلبك', title: 'وصلنا طلبك', lines: [`شكرًا ${contact}. نراجع الطلبات خلال يومي عمل.`, 'عند الموافقة يصلك بريد فيه رابط لمرة واحدة لعرض مفاتيح API.'] } });
  const admin = require('../config').config.operator.email || process.env.ADMIN_EMAIL;
  if (admin) mail({ to: admin, key: `papply-admin:${a.id}`, kind: 'ops', subject: `Partner application: ${business}`, title: 'New partner application', lines: [`${business} (${platform}) — ${website}`, `${contact} · ${email} · ${country} · sells to ${markets.join(', ')}`, a.message || ''], button: { text: 'Review in the admin', url: `${site()}/admin#/partners` } });
  return { id: a.id, status: 'pending' };
}

// ---------- one-time key links ----------
function encKey() { return crypto.createHash('sha256').update(`partner-reveal|${require('./catalog').secret()}`).digest(); }
function seal(obj) {
  const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', encKey(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
function unseal(s) {
  const raw = Buffer.from(s, 'base64'); const d = crypto.createDecipheriv('aes-256-gcm', encKey(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8'));
}
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

/** Approve: organisation, store, keys, and the email with the one-time link. Returns the link for the admin too. */
function approve(id, opts = {}, by) {
  const a = db.partner_applications.get(String(id)); if (!a) throw httpError(404, 'Application not found');
  if (a.status !== 'pending') throw httpError(409, `This application is already ${a.status}`);
  const org = store.createOrg({ name: a.business_name, contact_email: a.email, notes: `Self-service application ${a.id} · ${a.website}` }, by);
  const st = store.createStore(org.id, { name: a.business_name, platform: a.platform, markets: opts.markets || a.markets, markup_pct: opts.markup_pct || 0, locales: a.lang === 'ar' ? ['en', 'ar'] : ['en'] }, by);
  const keys = [store.issueKey(st.id, { env: 'sandbox', label: 'self-service' }, by)];
  if (store.liveEnabled() && opts.live !== false) keys.push(store.issueKey(st.id, { env: 'live', label: 'self-service' }, by));
  const token = crypto.randomBytes(24).toString('base64url');
  db.partner_reveals.insert({ token_hash: sha(token), application_id: a.id, store_id: st.id, sealed: seal(keys.map((k) => ({ env: k.env, key: k.key, scopes: k.scopes }))), expires_at: Date.now() + REVEAL_DAYS * 86400e3, revealed_at: null });
  db.partner_applications.update(a.id, { status: 'approved', decided_at: Date.now(), decided_by: by?.id || null, org_id: org.id, store_id: st.id });
  const url = `${site()}/partners#/keys/${token}`;
  mail({ to: a.email, key: `papprove:${a.id}`, desk: 'api', attachments: guide(a.lang), kind: 'seller', app: 'api', lang: a.lang, subject: 'KINAN Partner API: you are approved — your API keys', title: 'Welcome to KINAN Partners',
    lines: [`${a.business_name} is approved.`, `Open the link below to see your API keys. It works once and for ${REVEAL_DAYS} days — copy the keys somewhere safe.`, `Then sign in at ${site()}/partners with your key to pick KINAN products, or follow the attached guide and ${site()}/docs/partner-api.`],
    button: { text: 'Show my API keys', url },
    ar: { subject: 'واجهة شركاء KINAN: تمت الموافقة — مفاتيح API', title: 'أهلًا بك في شركاء KINAN', lines: [`تمت الموافقة على ${a.business_name}.`, `افتح الرابط لعرض مفاتيح API. يعمل مرة واحدة ولمدة ${REVEAL_DAYS} أيام، فاحفظ المفاتيح في مكان آمن.`, `بعدها ادخل إلى ${site()}/partners بمفتاحك لاختيار منتجات KINAN، أو اتبع الدليل المرفق وصفحة ${site()}/docs/partner-api.`], button: { text: 'اعرض مفاتيحي', url } } });
  return { application: db.partner_applications.get(a.id), store_id: st.id, keys: keys.map((k) => ({ env: k.env, prefix: k.prefix })), reveal_url: url, emailed: require('../mailer').enabled() };
}

function reject(id, reason, by) {
  const a = db.partner_applications.get(String(id)); if (!a) throw httpError(404, 'Application not found');
  if (a.status !== 'pending') throw httpError(409, `This application is already ${a.status}`);
  const why = clean(reason, 400);
  db.partner_applications.update(a.id, { status: 'rejected', decided_at: Date.now(), decided_by: by?.id || null, reason: why });
  mail({ to: a.email, key: `preject:${a.id}`, desk: 'api', kind: 'seller', app: 'api', lang: a.lang, subject: 'KINAN Partner API: your application', title: 'About your application',
    lines: ['Thank you for your interest. We cannot open a partner account for you right now.', why ? `Reason: ${why}` : '', 'You are welcome to apply again later.'].filter(Boolean),
    ar: { subject: 'واجهة شركاء KINAN: بخصوص طلبك', title: 'بخصوص طلبك', lines: ['شكرًا لاهتمامك. لا نستطيع فتح حساب شريك لك حاليًا.', why ? `السبب: ${why}` : '', 'يمكنك التقديم مرة أخرى لاحقًا.'].filter(Boolean) } });
  return db.partner_applications.get(a.id);
}

/** The keys behind a one-time link: shown once, then the encrypted copy is deleted. */
function reveal(token) {
  const t = String(token || '');
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(t)) throw httpError(404, 'This link is not valid');
  const r = db.partner_reveals.find((x) => x.token_hash === sha(t));
  if (!r) throw httpError(404, 'This link is not valid');
  if (r.revealed_at) throw httpError(410, 'These keys were already shown. Ask KINAN for a new key if you lost them.');
  if (Date.now() > r.expires_at) { db.partner_reveals.update(r.id, { sealed: null }); throw httpError(410, 'This link has expired. Ask KINAN for a new one.'); }
  const keys = unseal(r.sealed);
  db.partner_reveals.update(r.id, { sealed: null, revealed_at: Date.now() });
  const st = db.partner_stores.get(r.store_id);
  return { store: st ? { id: st.id, name: st.name, markets: st.entitlements.markets } : null, keys, note: 'Copy these keys now — this page cannot show them again.' };
}

/** Expired links lose their encrypted copy (called from the admin list). */
function sweep(now = Date.now()) { for (const r of db.partner_reveals.all((x) => x.sealed && now > x.expires_at)) db.partner_reveals.update(r.id, { sealed: null }); }

function list() {
  sweep();
  return { platforms: PLATFORMS, markets: store.MARKETS, applications: db.partner_applications.all().sort((a, b) => b.created_at - a.created_at).slice(0, 300) };
}

module.exports = { apply, approve, reject, reveal, list, sweep, PLATFORMS };
