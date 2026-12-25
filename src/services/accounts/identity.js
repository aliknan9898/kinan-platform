// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * One Kinan ID per person, for every Kinan app.
 *
 *  - Every customer or seller account gets a Kinan ID (KN + 8 characters) at its first sign-in. Accounts with the same
 *    email share it. It is a label for parcels and support, NOT a credential: knowing it opens nothing.
 *  - A signed-in customer can enter the Seller Center (and a seller the shop) without a second sign-up: openApp().
 *    Sign-ups do not prove an email address, so sharing an address is not enough to enter an EXISTING account: the two
 *    accounts must be linked, both opened through the same Google account, or its password is asked for once.
 *  - The emails that go with it, one per subject: welcome, invitation to sell, warehouse addresses.
 */
const crypto = require('crypto');
const db = require('../../db');
const auth = require('../../auth');
const { httpError } = auth;

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O, U: read aloud and hand-written on parcels
const ID_RE = /^KN[0-9A-HJKMNP-TV-Z]{8}$/;
const ROLES = ['buyer', 'seller'];
const OTHER = { buyer: 'seller', seller: 'buyer' };
const TARGET = { shop: 'buyer', seller: 'seller' };

const newId = () => `KN${Array.from(crypto.randomBytes(8), (b) => ALPHABET[b % 32]).join('')}`;
/** What a person typed or a scanner read → the ID, or null. */
function normalize(v) {
  const s = String(v || '').toUpperCase().replace(/[\s-]+/g, '').replace(/^KN(.*)$/, (m, rest) => `KN${rest.replace(/O/g, '0').replace(/[IL]/g, '1')}`);
  return ID_RE.test(s) ? s : null;
}

/** The account with its Kinan ID (given now if it has none). Staff and system accounts have none. */
function ensure(user) {
  const u = user && db.users.get(user.id);
  if (!u || !ROLES.includes(u.role) || u.system || u.status === 'deleted' || u.kinan_id) return u;
  const twin = u.email && db.users.find((x) => x.email === u.email && x.kinan_id && ROLES.includes(x.role));
  let id = twin?.kinan_id;
  while (!id || (!twin && db.users.find((x) => x.kinan_id === id))) id = newId();
  return db.users.update(u.id, { kinan_id: id });
}

/** Warehouse staff: who a Kinan ID belongs to. The customer account first, else the seller account. */
function whoIs(value) {
  const id = normalize(value); if (!id) throw httpError(400, 'This is not a Kinan ID (KN followed by 8 characters)');
  const all = db.users.all((u) => u.kinan_id === id && u.status === 'active');
  const u = all.find((x) => x.role === 'buyer') || all[0];
  if (!u) throw httpError(404, 'No customer has this Kinan ID');
  return { kinan_id: id, user_id: u.id, name: u.name || '', email: u.email || null, phone: u.phone || null, country: u.delivery_country || null, seller: all.some((x) => x.role === 'seller') };
}

// ---------- one sign-in for the shop and the Seller Center ----------
const linked = (a, b) => Boolean(a.linked_user === b.id && b.linked_user === a.id) || Boolean(a.google_sub && a.google_sub === b.google_sub && !a.pass);

/** The other account of the person signed in with `from` for `app`, and what entering it needs. */
function access(from, app) {
  const role = TARGET[app]; if (!role) throw httpError(400, 'Unknown app');
  const me = from && db.users.get(from.id);
  // Phone-only accounts have no address to open a shop with; the owner and staff have their own rules (auth.requireRole)
  if (!me || me.role !== OTHER[role] || me.status !== 'active' || !me.email || auth.isOwner(me) || auth.ownerEmail(me.email)) return { available: false };
  const same = auth.usersByEmail(me.email);
  if (same.some((u) => auth.isStaff(u))) return { available: false };
  const target = same.find((u) => u.role === role);
  return { available: true, email: me.email, name: me.name || '', state: !target ? 'create' : linked(me, target) ? 'open' : 'password', me, target };
}
const accessView = (from, app) => { const { me, target, ...view } = access(from, app); return view; };

function openApp(from, app, b = {}, { ip, canCreate = true } = {}) {
  const a = access(from, app);
  if (!a.available) throw httpError(403, 'Sign in to this app with its own account');
  let { target } = a;
  if (a.state === 'password') {
    if (!target.pass || !auth.checkPassword(String(b.password || ''), target.pass)) throw Object.assign(httpError(target.pass ? 401 : 403, target.pass ? 'Enter the password of this account once to connect it' : 'Sign in to this account with Google, Facebook or Apple'), { code: 'link_password' });
    link(a.me, target);
  }
  if (a.state === 'create') {
    if (!canCreate) throw httpError(503, 'New accounts are paused right now');
    if (app === 'seller' && b.accept_terms !== true) throw Object.assign(httpError(400, 'Please read and accept the Seller Terms to open your shop'), { code: 'accept_terms' });
    if (app === 'shop' && b.accept_terms !== true) throw Object.assign(httpError(400, 'Please accept the Terms of Service'), { code: 'accept_terms' });
    // Same person, same proof: the new account opens with the password or Google / Facebook account already in use
    target = db.users.insert({ email: a.me.email, name: a.me.name, role: TARGET[app], status: 'active', pass: a.me.pass || null, google_sub: a.me.google_sub || null, facebook_id: a.me.facebook_id || null, lang: a.me.lang || null, ...(app === 'shop' ? { terms: consent('one_account', ip) } : {}) });
    link(a.me, target);
    if (app === 'seller') {
      const { config } = require('../../config');
      const seller = db.sellers.insert({ user_id: target.id, shop_name: String(b.shop_name || a.me.name || a.me.email).trim().slice(0, 80), status: 'pending', commission_pct: config.defaultCommissionPct, auto_pay: false, taobao: null, terms: { version: auth.SELLER_TERMS_VERSION, accepted_at: Date.now(), ip: ip || null } });
      target = db.users.update(target.id, { seller_id: seller.id });
      ensure(target);
      require('../../notify').sellerWelcome(seller);
    } else { ensure(target); joined(target); }
  }
  return { ...auth.createSession(db.users.get(target.id)), created: a.state === 'create' };
}
function link(a, b) { db.users.update(a.id, { linked_user: b.id }); db.users.update(b.id, { linked_user: a.id }); }

/** The customer's agreement to the Terms of Service, recorded where the sign-up screen shows it. */
const consent = (method, ip) => ({ version: require('../../legal').UPDATED, accepted_at: Date.now(), method, ip: ip || null });

// ---------- emails ----------
/** New Kinan Shop customer: welcome (with the stamped letter and their 50% code), then the invitation to sell, then the warehouses. */
async function joined(user) {
  const u = ensure(user); if (!u?.email) return;
  const notify = require('../../notify');
  let gift = null; try { gift = require('../storefront/growth').welcomeCode(u); } catch (e) { console.error('[identity] welcome code', e.message); }
  await notify.customerWelcome(u, gift);
  if (!db.users.find((x) => x.email === u.email && x.role === 'seller')) await notify.sellerInvite(u);
  await warehouseMail(u);
}

/** The warehouse addresses with the person's ID: once per person, and only when at least one warehouse is open to customers. */
async function warehouseMail(user) {
  const u = db.users.get(user.id); if (!u?.email || !u.kinan_id || u.status !== 'active') return null;
  if (db.users.find((x) => x.kinan_id === u.kinan_id && x.warehouse_mail_at)) return null;
  const at = Date.now();
  db.users.update(u.id, { warehouse_mail_at: at }); // before the first await: two sign-ins at once send one email
  const undo = () => { if (db.users.get(u.id)?.warehouse_mail_at === at) db.users.update(u.id, { warehouse_mail_at: null }); };
  try {
    const list = await require('../shipping/customerWarehouses').addressesFor(u.kinan_id);
    const rec = list.length ? await require('../../notify').warehouseAddresses(u, list) : null;
    if (rec?.status !== 'sent') undo(); // no warehouse open yet, or not delivered: tried again at a later sign-in
    return rec;
  } catch (e) { undo(); throw e; }
}

/** Every sign-in: the ID, and the warehouse email for accounts that never had it. Never blocks the sign-in. */
function onSignIn(user) {
  const u = ensure(user);
  if (u?.kinan_id && Date.now() - (u.created_at || 0) > 60e3) warehouseMail(u).catch((e) => console.error('[identity] warehouse mail', e.message));
  return u;
}

module.exports = { ensure, normalize, whoIs, accessView, openApp, consent, joined, onSignIn, warehouseMail, ID_RE };
