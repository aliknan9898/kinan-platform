// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Accounts & sessions. Roles: admin | seller | buyer | warehouse.
 * Web sites use an HttpOnly cookie; native apps send `Authorization: Bearer <token>`.
 */
const crypto = require('crypto');
const db = require('./db');
const { config } = require('./config');

const SESSION_TTL = 30 * 86400e3;
const ROLES = ['admin', 'seller', 'buyer', 'warehouse', 'procurement', 'finance', 'support', 'operator', 'ly_staff', 'kinan_store'];
/** Staff roles the admin can create, and what each one is for. */
const STAFF_ROLES = {
  operator: 'Limited Admin workspace and assigned business email',
  ly_staff: 'Libya only: the Libya functions the owner grants (catalogue, stock, orders, coverage, finance)',
  admin: 'Everything', procurement: 'Buys orders on Taobao / AliExpress, answers item requests',
  warehouse: 'Receives, checks and ships parcels in China', finance: 'Withdrawals, refunds, wallets and reports',
  support: 'Customer questions: orders, returns, item requests, password links',
  kinan_store: 'Runs the Kinan store in Seller Center: shop profile, products, orders and messages (no payouts, bank details or terms)'
};

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}
function checkPassword(pw, stored) {
  const parts = String(stored).split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt' || !/^[0-9a-f]{32}$/i.test(parts[1]) || !/^[0-9a-f]{128}$/i.test(parts[2])) return false;
  const key = crypto.scryptSync(String(pw), Buffer.from(parts[1], 'hex'), 64);
  return crypto.timingSafeEqual(key, Buffer.from(parts[2], 'hex'));
}

const httpError = (status, message) => Object.assign(new Error(message), { status });
/** An address on the admin allowlist (ADMIN_EMAIL / ADMIN_GOOGLE_EMAILS). */
const ownerEmail = (e) => Boolean(e && config.adminGoogleEmails.includes(String(e).trim().toLowerCase()));
/**
 * The platform owner: an allowlisted address that is PROVEN — the admin account, or an account Google has confirmed
 * (signed in with Google at least once). An allowlisted email typed into a sign-up form proves nothing, so it gives no rights.
 * Has full access to every app.
 */
const isOwner = (u) => Boolean(u && u.email && ownerEmail(u.email) && (u.role === 'admin' || u.google_sub));
/** A profile picture Google or Facebook gave us: https on their own image hosts only, else null. Google's 96px default is asked at 192px. */
function avatarUrl(url) {
  let u; try { u = new URL(String(url || '')); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.port || u.href.length > 2000 || !/(^|\.)(googleusercontent\.com|fbcdn\.net|fbsbx\.com)$/.test(u.hostname)) return null;
  return u.href.replace(/=s96-c$/, '=s192-c');
}
const publicUser = (u) => u && { id: u.id, email: u.email, name: u.name, role: u.role, ...(avatarUrl(u.avatar) ? { avatar: avatarUrl(u.avatar) } : {}), status: u.status, seller_id: u.seller_id, ...(u.kinan_id ? { kinan_id: u.kinan_id } : {}), owner: isOwner(u) || undefined, ...(u.delivery_country ? { delivery_country: u.delivery_country } : {}), ...(u.display_currency !== undefined ? { display_currency: u.display_currency } : {}), ...(u.role === 'ly_staff' ? { ly_perms: u.ly_perms || [] } : {}), ...(u.role === 'operator' ? { access: require('./services/accounts/staffAccess').grantsOf(u), access_tabs: require('./services/accounts/staffAccess').tabsOf(u) } : isOwner(u) ? { access: require('./services/accounts/staffAccess').ownerGrants() } : {}), ...(u.must_change_password ? { must_change_password: true } : {}) };

/**
 * Kinan's own store (`official: true`): the "Kinan" shop buyers see on product cards — the system shop that holds
 * Kinan's sourced products (buyforme.systemSeller). Run by the owner and by staff with the kinan_store role.
 * Exactly one shop is official; an earlier choice (the owner's personal shop) is cleared.
 */
function kinanStore() {
  const s = require('./services/orders/buyforme').systemSeller();
  for (const x of db.sellers.all((y) => y.official && y.id !== s.id)) db.sellers.update(x.id, { official: false });
  return s.official ? s : db.sellers.update(s.id, { official: true });
}

/** The owner's seller shop: the Kinan store once it exists (created on first use, already approved). */
function ownerSeller(user) {
  const official = db.sellers.find((x) => x.official);
  if (official) return official;
  let s = user.seller_id && db.sellers.get(user.seller_id);
  if (!s) {
    s = db.sellers.insert({ user_id: user.id, shop_name: String(user.name || 'Kinan').slice(0, 60), status: 'active', commission_pct: config.defaultCommissionPct, auto_pay: false, taobao: null });
    db.users.update(user.id, { seller_id: s.id });
  }
  return s;
}

const identity = () => require('./services/accounts/identity'); // one Kinan ID per person (loaded late: it uses this module)
const background = (p) => { Promise.resolve(p).catch((e) => console.error('[identity]', e.message)); };
/**
 * Undo "one sign-in for both apps" (services/accounts/identity.js) when an account's proof of ownership changes — a new password,
 * or a first link to Google / Facebook / Apple — so whoever used it before cannot come back in through the other account.
 */
function unlinkApps(userId) {
  for (const x of db.users.all((y) => y.linked_user === userId || (y.id === userId && y.linked_user))) db.users.update(x.id, { linked_user: null });
  return db.users.get(userId);
}

function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '')); }

/**
 * One email can have a customer account (Kinan Shop) AND a seller account (Seller Center) — two separate
 * accounts, each with its own password and session. Staff emails stay unique.
 */
const APP_ROLE = { shop: 'buyer', seller: 'seller' };
const isStaff = (u) => u && (u.role === 'admin' || Object.hasOwn(STAFF_ROLES, u.role));
const usersByEmail = (email) => db.users.all((u) => u.email === String(email || '').trim().toLowerCase());

// The Seller Terms version a seller must accept (public/legal/seller-terms.html); a new version asks sellers again
const SELLER_TERMS_VERSION = '2026-12-03';
/** An address that may open this kind of account, in lower case; throws when it may not. */
function checkNewEmail(email, role) {
  if (!validEmail(email)) throw httpError(400, 'Invalid email');
  email = email.trim().toLowerCase();
  // The owner's addresses sign in with Google only: nobody can claim them with a password
  if (ownerEmail(email)) throw httpError(409, 'This email signs in with Google — tap “Continue with Google”');
  const same = usersByEmail(email);
  if (same.some((u) => u.role === role || isStaff(u))) throw httpError(409, role === 'seller' ? 'This email already has a seller account — sign in instead' : 'This email already has a Kinan Shop account — sign in instead');
  return email;
}
function register({ email, password, name, role, shop_name, lang, accept_terms, ip, app, code }) {
  if (!['buyer', 'seller'].includes(role)) throw httpError(400, 'Account type not allowed');
  if (role === 'seller' && accept_terms !== true) throw httpError(400, 'Please read and accept the Seller Terms to open your shop');
  if (!validEmail(email)) throw httpError(400, 'Invalid email');
  if (typeof password !== 'string' || password.length < 8) throw httpError(400, 'Password must be at least 8 characters');
  email = checkNewEmail(email, role);
  const emailCode = require('./emailCode'); const proven = role === 'buyer' && app !== 'libya' && emailCode.enabled();
  if (proven) emailCode.use(email, code); // the last check: a code is spent only on an account that is created
  const user = db.users.insert({ email, name: String(name || '').slice(0, 80), role, status: 'active', pass: hashPassword(password), ...(proven ? { email_verified_at: Date.now() } : {}), lang: ['ar', 'en', 'fr', 'de', 'it', 'es'].includes(lang) ? lang : null, ...(role === 'buyer' && app !== 'libya' ? { terms: identity().consent('email', ip) } : {}) });
  if (role === 'seller') {
    // Sellers start as "pending" until an admin approves them
    const seller = db.sellers.insert({
      user_id: user.id, shop_name: String(shop_name || name || email).slice(0, 80),
      status: 'pending', commission_pct: config.defaultCommissionPct, auto_pay: false, taobao: null,
      terms: { version: SELLER_TERMS_VERSION, accepted_at: Date.now(), ip: ip || null }
    });
    db.users.update(user.id, { seller_id: seller.id });
    const u = identity().ensure(user);
    require('./notify').sellerWelcome(seller); // the terms were accepted in this form
    return publicUser(u);
  }
  const u = identity().ensure(user);
  if (app !== 'libya') background(identity().joined(u)); // the welcome emails for new Kinan Shop customers
  return publicUser(u);
}

function createStaff({ email, password, name, role, mailboxes = [], ly_perms = [], access = {} }) {
  if (!Object.hasOwn(STAFF_ROLES, role)) throw httpError(400, 'Invalid role');
  if (!validEmail(email) || typeof password !== 'string' || password.length < (['operator', 'ly_staff'].includes(role) ? 12 : 8)) throw httpError(400, 'Invalid data');
  email = email.trim().toLowerCase();
  if (db.users.find((u) => u.email === email)) throw httpError(409, 'Email is already registered');
  return publicUser(db.users.insert({ email, name, role, status: 'active', pass: hashPassword(password), ...(role === 'operator' ? { mailboxes, access: require('./services/accounts/staffAccess').sanitize(access) } : {}), ...(role === 'ly_staff' ? { ly_perms: (Array.isArray(ly_perms) ? ly_perms : []).filter((f) => ['catalog', 'stock', 'orders', 'coverage', 'finance'].includes(f)) } : {}) }));
}

/** Sign in. `app` (shop / seller) picks the right account when the email has both. */
function login(email, password, app, lang) {
  const all = usersByEmail(email);
  const role = APP_ROLE[app];
  // The app's own account first; staff and the owner can sign in anywhere
  const list = role ? all.filter((u) => u.role === role || isStaff(u) || isOwner(u)) : all;
  // The owner's addresses (except the admin account set up with ADMIN_PASSWORD) sign in with Google only
  const u = list.find((x) => x.pass && !(ownerEmail(x.email) && x.role !== 'admin') && checkPassword(String(password || ''), x.pass));
  if (!u) {
    if (list.some((x) => ownerEmail(x.email) && x.role !== 'admin')) throw httpError(401, 'This account uses Google sign-in — tap “Continue with Google”');
    if (list.some((x) => !x.pass && x.google_sub)) throw httpError(401, 'This account uses Google sign-in — tap “Continue with Google”');
    if (list.some((x) => !x.pass && x.facebook_id)) throw httpError(401, 'This account uses Facebook sign-in — tap “Continue with Facebook”');
    if (list.some((x) => !x.pass && x.apple_sub)) throw httpError(401, 'This account uses Sign in with Apple — tap “Continue with Apple”');
    if (role && !list.length && all.length) throw httpError(401, role === 'seller' ? 'This email has no seller account yet — tap “Open a shop”' : 'This email has no Kinan Shop account yet — tap “Create account”');
    throw httpError(401, 'Incorrect email or password');
  }
  return createSession(u, lang);
}

/** Languages a person can choose in the apps. */
const LANGS = ['en', 'ar', 'fr', 'de', 'it', 'es'];
/** Start a session for a user who has already been verified (password or Google). `lang`: the language they signed in with; emails follow it. */
function createSession(u, lang) {
  if (u.status !== 'active') throw httpError(403, 'Account is suspended');
  if (LANGS.includes(lang) && u.lang !== lang) u = db.users.update(u.id, { lang });
  const token = crypto.randomBytes(32).toString('base64url');
  db.sessions.insert({ token_hash: sha(token), user_id: u.id, expires_at: Date.now() + SESSION_TTL });
  return { token, user: publicUser(identity().onSignIn(u) || u) };
}

function logout(token) {
  const s = db.sessions.find((x) => x.token_hash === sha(token));
  if (s) db.sessions.remove(s.id);
}

const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

/** Each app keeps its own sign-in cookie, so the same email can be signed in to Kinan Shop and the Seller Center at once. */
const cookieName = (role) => (role === 'seller' ? 'ssid' : 'sid');
/** Requests from the Seller Center (its pages, its API, or calls marked X-Kinan-App: seller). */
const sellerContext = (req) => req.headers['x-kinan-app'] === 'seller' || /^\/(api\/seller|seller)(\/|$|\?|\.)/.test(req.url || '');
function readCookie(req, name) {
  const c = (req.headers.cookie || '').split(';').map((x) => x.trim()).find((x) => x.startsWith(`${name}=`));
  if (!c) return null;
  // A malformed cookie value (e.g. a stray "%") is treated as absent rather than failing the whole request with a 500.
  try { return decodeURIComponent(c.slice(name.length + 1)); } catch { return null; }
}
function tokenFromRequest(req) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7).trim();
  if (sellerContext(req)) {
    const t = readCookie(req, 'ssid');
    if (t) return t;
    // Sellers signed in before separate cookies existed keep their session
    const old = readCookie(req, 'sid'); const s = old && db.sessions.find((x) => x.token_hash === sha(old));
    const u = s && db.users.get(s.user_id);
    return u && (u.role === 'seller' || isOwner(u)) ? old : null;
  }
  return readCookie(req, 'sid');
}

function authenticate(req) { return userOfToken(tokenFromRequest(req)); }
function userOfToken(t) {
  if (!t) return null;
  const s = db.sessions.find((x) => x.token_hash === sha(t));
  if (!s || s.expires_at < Date.now()) return null;
  const u = db.users.get(s.user_id);
  if (!u || u.status !== 'active') return null;
  return publicUser(u);
}

/** Who is signed in to the OTHER app in this browser (shop cookie for the Seller Center and the reverse), or the Bearer token's account. */
function otherAppUser(req, app) {
  const h = req.headers.authorization || '';
  return userOfToken(h.startsWith('Bearer ') ? h.slice(7).trim() : readCookie(req, app === 'seller' ? 'sid' : 'ssid'));
}

function requireRole(user, ...roles) {
  if (!user) throw httpError(401, 'Please sign in first');
  // The owner always runs the Kinan store in Seller Center, also from an account whose role is seller (e.g. their
  // Gmail first used to open a personal shop): never that personal shop.
  if (user.owner && user.role === 'seller' && roles.includes('seller')) {
    const s = ownerSeller(user);
    return { user: { ...user, seller_id: s.id }, seller: s };
  }
  if (user.owner && !roles.includes(user.role)) {
    // Owner: act as whichever role this route needs (admin first, so admin-only checks pass)
    const role = roles.includes('admin') ? 'admin' : roles[0];
    const acting = { ...user, role };
    if (role === 'seller') { const s = ownerSeller(user); acting.seller_id = s.id; return { user: acting, seller: s }; }
    return { user: acting };
  }
  // Kinan store staff: Seller Center routes act on the Kinan store (money and legal routes are refused in server.js)
  if (user.role === 'kinan_store' && roles.includes('seller')) {
    const s = kinanStore();
    return { user: { ...user, role: 'seller', seller_id: s.id, store_staff: true }, seller: s };
  }
  if (!roles.includes(user.role)) throw httpError(403, 'Not allowed for this account');
  if (user.role === 'seller') {
    const s = db.sellers.get(user.seller_id);
    if (!s) throw httpError(403, 'Seller account not found');
    return { user, seller: s };
  }
  return { user };
}

function bootstrapAdmin() {
  if (db.users.find((u) => u.role === 'admin')) return;
  if (config.bootstrapAdminEmail && config.bootstrapAdminPassword) {
    createStaff({ email: config.bootstrapAdminEmail, password: config.bootstrapAdminPassword, name: 'Admin', role: 'admin' });
    console.log(`[auth] admin created: ${config.bootstrapAdminEmail}`);
  } else {
    console.warn('[auth] no admin yet — set ADMIN_EMAIL and ADMIN_PASSWORD');
  }
}

// ---------- password reset ----------
const RESET_TTL = 3600e3;
/** One-hour, single-use reset token. Only its hash is stored. */
/**
 * Google has just confirmed this address for an account that was not linked to Google yet. For the owner's addresses,
 * a password or sessions on it may have been set up by someone else (sign-ups were not checked before): drop them.
 */
function secureOwnerLink(u) {
  if (!u || !ownerEmail(u.email) || u.role === 'admin') return u;
  for (const x of db.sessions.all((t) => t.user_id === u.id)) db.sessions.remove(x.id);
  return u.pass ? db.users.update(u.id, { pass: null }) : u;
}

/**
 * First link of an existing customer / seller account to Google, Apple or Facebook, found by its email. Sign-ups do not
 * prove the address, so everything set up before the link may belong to someone else: the password, sessions, reset
 * links, notification devices and the connection to the other app all go. The person signs in with the provider from now
 * on, or sets a new password through the emailed reset link. Call BEFORE the new session is created.
 */
function secureFirstLink(u) {
  const mine = (x) => x.user_id === u.id;
  for (const x of db.sessions.all(mine)) db.sessions.remove(x.id);
  for (const x of db.tokens.all((t) => t.kind === 'reset' && mine(t))) db.tokens.remove(x.id);
  for (const x of db.push_subs.all(mine)) db.push_subs.remove(x.id);
  for (const x of db.devices.all(mine)) db.devices.remove(x.id);
  unlinkApps(u.id);
  return u.pass ? db.users.update(u.id, { pass: null }) : db.users.get(u.id);
}

/**
 * Once, after the update that made Google the owner's only way in: owner-address accounts that Google never confirmed
 * lose their password and sessions (they may not be the owner's). The owner signs in again with Google.
 */
function secureOwnerAccounts() {
  if (db.settings.get('set_owner_secured_v1')) return 0;
  let n = 0;
  for (const u of db.users.all((x) => ownerEmail(x.email) && x.role !== 'admin')) {
    const sessions = db.sessions.all((t) => t.user_id === u.id);
    for (const x of sessions) db.sessions.remove(x.id);
    if (u.pass) db.users.update(u.id, { pass: null });
    if (sessions.length || u.pass) n++;
  }
  db.settings.insert({ id: 'set_owner_secured_v1', at: Date.now(), accounts: n });
  if (n) console.log(`[auth] owner email accounts secured: ${n} (sign in with Google)`);
  return n;
}

function createResetToken(user) {
  for (const t of db.tokens.all((x) => x.kind === 'reset' && x.user_id === user.id)) db.tokens.remove(t.id);
  const token = crypto.randomBytes(32).toString('base64url');
  db.tokens.insert({ kind: 'reset', token_hash: sha(token), user_id: user.id, expires_at: Date.now() + RESET_TTL });
  return token;
}
function resetPassword(token, password) {
  if (!password || String(password).length < 8) throw httpError(400, 'Password must be at least 8 characters');
  const t = token && db.tokens.find((x) => x.kind === 'reset' && x.token_hash === sha(token));
  if (!t || t.expires_at < Date.now()) throw httpError(400, 'This reset link has expired or was already used. Ask for a new one.');
  db.tokens.remove(t.id);
  const u = db.users.get(t.user_id);
  if (!u || u.status !== 'active') throw httpError(403, 'Account is not active');
  db.users.update(u.id, { pass: hashPassword(String(password)) });
  unlinkApps(u.id);
  for (const s of db.sessions.all((x) => x.user_id === u.id)) db.sessions.remove(s.id); // sign out everywhere
  return createSession(db.users.get(u.id));
}

module.exports = { avatarUrl, LANGS, SELLER_TERMS_VERSION, unlinkApps, otherAppUser, checkPassword, kinanStore, isOwner, ownerEmail, secureOwnerLink, secureFirstLink, secureOwnerAccounts, isStaff, usersByEmail, APP_ROLE, cookieName, sellerContext, tokenFromRequest, STAFF_ROLES, createResetToken, resetPassword, register, checkNewEmail, createStaff, login, createSession, validEmail, logout, authenticate, requireRole, bootstrapAdmin, httpError, publicUser, ROLES, hashPassword };
