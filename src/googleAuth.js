// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * "Continue with Google" for Kinan Shop (customers) and the Seller Center (sellers).
 * OAuth 2.0 authorization-code flow with state + nonce. The ID token comes straight from
 * Google's token endpoint over TLS, so its claims are trusted after checking iss/aud/exp/nonce.
 * Admin: only addresses on the allowlist (ADMIN_EMAIL / ADMIN_GOOGLE_EMAILS). Warehouse staff use passwords.
 * Kinan Ship app ("ship") and the Seller app ("seller_app", kinanseller://signin): the same flow in the phone's browser, then a hand-back to the app instead of a cookie.
 * The app sends a PKCE challenge (S256) with /auth/google; the callback redirects to kinanship://signin with a one-time
 * code (2 minutes); the app trades code + verifier for a session at POST /api/auth/google/handoff. Another app that
 * catches the kinanship:// link cannot use the code without the verifier, which never leaves the Kinan Ship app.
 */
const crypto = require('crypto');
const db = require('./db');
const { config } = require('./config');
const { avatarUrl, httpError, createSession, isOwner, ownerEmail, secureOwnerLink, secureFirstLink, LANGS } = require('./auth');

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const STATE_TTL = 10 * 60e3;
const APPS = {
  shop: { role: 'buyer', home: '/' }, seller: { role: 'seller', home: '/seller' }, admin: { role: 'admin', home: '/admin' },
  libya: { role: 'buyer', home: '/ly' }, // the independent Libya shop
  ship: { role: 'buyer', home: 'kinanship://signin', handoff: true },
  // The Seller app signs existing sellers in; new shops are opened on the website (identity checks, terms).
  seller_app: { role: 'seller', home: 'kinanseller://signin', handoff: true, signInOnly: true },
  // The Admin app: the same rule as the admin dashboard (only the owner's allowlisted Google addresses; employees sign
  // in with email and password), the session handed to the app like Ship / Seller.
  admin_app: { role: 'admin', home: 'kinanadmin://signin', handoff: true, admin: true },
  // The Warehouse app: Google is for the owner's allowlisted addresses, like the Admin app; staff use a password.
  warehouse_app: { role: 'admin', home: 'kinanwarehouse://signin', handoff: true, admin: true },
  // The Reels app: customers, the same account as Kinan Shop.
  reels_app: { role: 'buyer', home: 'kinanreels://signin', handoff: true },
  // The Shop app (shop.kinan.app); "shop" itself is the website.
  shop_app: { role: 'buyer', home: 'kinanshop://signin', handoff: true },
};
/** The customer apps: the same browser flow and hand-back also ends "Continue with Facebook" and "Continue with Apple" there. */
const CUSTOMER_APPS = ['shop_app', 'reels_app', 'ship'];
/** Kinan Ship shows no shop terms at sign-in, so no consent to them is recorded there. */
const SHOP_TERMS = ['shop', 'shop_app', 'reels_app'];
/** Where an app's sign-in ends (also for errors before Google): the page, or the app's link. */
const homeFor = (app) => (APPS[app] ? APPS[app].home : '/');
/** The one list of places that can start this sign-in; /auth/google sends anything else to the shop. */
const knownApp = (app) => Object.hasOwn(APPS, String(app));
const HANDOFF_TTL = 2 * 60e3;
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/; // base64url SHA-256, RFC 7636
const VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;

const enabled = () => Boolean(config.googleClientId && config.googleClientSecret);

/** Only same-site hash routes are allowed as the place to land after sign-in. */
const safeNext = (n) => (typeof n === 'string' && /^#\/[\w\-/%.?=&]*$/.test(n) && n.length < 200 ? n : '');

function authorizeUrl(app, next, lang, challenge) {
  if (!enabled()) throw httpError(503, 'Google sign-in is not set up yet');
  if (!APPS[app]) throw httpError(400, 'Unknown app');
  if (APPS[app].handoff) checkChallenge(challenge);
  const state = crypto.randomBytes(24).toString('base64url');
  const nonce = crypto.randomBytes(16).toString('base64url');
  db.oauthStates.insert({ id: `gg_${state}`, kind: 'google', app, nonce, next: safeNext(next), lang: LANGS.includes(lang) ? lang : null, ...(APPS[app].handoff ? { challenge } : {}), expires_at: Date.now() + STATE_TTL });
  const q = new URLSearchParams({
    client_id: config.googleClientId, redirect_uri: config.googleRedirectUri, response_type: 'code',
    scope: 'openid email profile', state, nonce, prompt: 'select_account'
  });
  return `${AUTH_URL}?${q}`;
}

function decodeIdToken(jwt) {
  const part = String(jwt || '').split('.')[1];
  if (!part) throw httpError(400, 'Google did not return an ID token');
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

/** Admin dashboard: the Google email must be on the allowlist. Links to (or creates) that admin account. */
function adminUser(claims) {
  const email = String(claims.email || '').toLowerCase();
  if (!config.adminGoogleEmails.includes(email)) throw httpError(403, 'This Google account is not allowed to open the admin dashboard');
  const mine = db.users.all((x) => x.email === email);
  // Google has confirmed the address, so every account with it is this person's (ownerEmail: they may not be linked yet)
  let u = mine.find((x) => x.role === 'admin') || mine.find((x) => ownerEmail(x.email) && x.role !== 'buyer') || mine.find((x) => x.role === 'buyer') || mine[0];
  if (u && u.google_sub && u.google_sub !== claims.sub) throw httpError(403, 'Google account mismatch');
  if (u && !u.google_sub) u = secureOwnerLink(u); // first link: drop a password or sessions someone else may have set up on it
  // The owner often signs in to the shop first with the same Gmail: an allowlisted customer account becomes the admin account
  if (u && u.role === 'buyer') u = db.users.update(u.id, { role: 'admin' });
  // The owner keeps their existing role (e.g. seller) and still gets the admin dashboard — see requireRole
  if (u && u.role !== 'admin' && !ownerEmail(u.email)) throw httpError(409, `${email} is already a ${u.role} account — use another Gmail for the admin dashboard`);
  if (u && u.google_sub && u.google_sub !== claims.sub) throw httpError(403, 'Google account mismatch');
  if (!u) u = db.users.insert({ email, name: String(claims.name || 'Admin').slice(0, 80), role: 'admin', status: 'active', pass: null, google_sub: claims.sub });
  else if (!u.google_sub) u = db.users.update(u.id, { google_sub: claims.sub });
  return u;
}

/** Find or create the Kinan account for a verified Google identity, and keep its picture the same as the Google account's. */
function upsertUser(claims, app, lang) {
  const u = accountFor(claims, app, lang);
  const avatar = avatarUrl(claims.picture);
  return avatar && avatar !== u.avatar ? db.users.update(u.id, { avatar }) : u;
}
function accountFor(claims, app, lang) {
  if (app === 'admin' || APPS[app]?.admin) return adminUser(claims);
  const email = String(claims.email || '').toLowerCase();
  const role = APPS[app].role;
  // The same Gmail can have a customer account and a seller account: use the one for this app
  const mine = db.users.all((x) => x.google_sub === claims.sub || x.email === email);
  // The owner: Google confirms the address, so their accounts are found by it (and secured when first linked)
  const owner = mine.find((x) => isOwner(x)) || (ownerEmail(email) && (mine.find((x) => x.role === role) || mine.find((x) => ['buyer', 'seller'].includes(x.role))));
  if (owner) {
    if (owner.google_sub && owner.google_sub !== claims.sub) throw httpError(403, 'Google account mismatch');
    return owner.google_sub ? owner : db.users.update(secureOwnerLink(owner).id, { google_sub: claims.sub });
  }
  if (mine.some((x) => !['buyer', 'seller'].includes(x.role))) throw httpError(403, 'Staff accounts must sign in with email and password');
  let u = mine.find((x) => x.role === role);
  if (u) {
    if (!u.google_sub) { secureFirstLink(u); u = db.users.update(u.id, { google_sub: claims.sub }); }
    return u;
  }
  if (APPS[app].signInOnly) throw httpError(403, 'This email has no seller account yet — tap “Open a shop”');
  const name = String(claims.name || claims.given_name || email.split('@')[0]).slice(0, 80);
  u = db.users.insert({ email, name, role, status: 'active', pass: null, google_sub: claims.sub, avatar: avatarUrl(claims.picture), lang: lang || (/^ar/i.test(String(claims.locale || '')) ? 'ar' : null), ...(SHOP_TERMS.includes(app) ? { terms: require('./services/accounts/identity').consent('google') } : {}) });
  if (role === 'seller') {
    const seller = db.sellers.insert({
      user_id: u.id, shop_name: `${String(claims.given_name || name).slice(0, 60)}'s Shop`,
      status: 'pending', commission_pct: config.defaultCommissionPct, auto_pay: false, taobao: null
    });
    u = db.users.update(u.id, { seller_id: seller.id });
  } else if (app !== 'libya') require('./services/accounts/identity').joined(u).catch((e) => console.error('[identity]', e.message)); // those emails are about Kinan Shop
  return u;
}

/** Handle Google's redirect. Returns { token, redirect }. */
async function callback({ code, state, error }) {
  const st = state && db.oauthStates.get(`gg_${state}`);
  if (state) db.oauthStates.remove(`gg_${state}`);
  if (!st || st.kind !== 'google' || st.expires_at < Date.now()) throw httpError(400, 'Sign-in link expired. Please try again.');
  const home = APPS[st.app].home;
  if (error || !code) return { redirect: st.app === 'shop' ? '/#/signin' : home };
  try { return await finish(code, st, home); } catch (e) { e.home = home; throw e; }
}

async function finish(code, st, home) {
  const r = await fetch(TOKEN_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: config.googleClientId, client_secret: config.googleClientSecret, redirect_uri: config.googleRedirectUri, grant_type: 'authorization_code' })
  });
  const tok = await r.json().catch(() => ({}));
  if (!r.ok) throw httpError(502, `Google sign-in failed: ${tok.error_description || tok.error || r.status}`);
  const c = decodeIdToken(tok.id_token);
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(c.iss)) throw httpError(400, 'Invalid Google token issuer');
  if (c.aud !== config.googleClientId) throw httpError(400, 'Google token was issued for another app');
  if (!(Number(c.exp) * 1000 > Date.now())) throw httpError(400, 'Google token expired');
  if (c.nonce !== st.nonce) throw httpError(400, 'Google sign-in could not be verified');
  if (!c.email || !(c.email_verified === true || c.email_verified === 'true')) throw httpError(403, 'Your Google email address is not verified');

  const u = upsertUser(c, st.app, st.lang);
  if (APPS[st.app].handoff) {
    return { redirect: handBack(u, st) };
  }
  const { token } = createSession(u, st.lang);
  return { token, role: st.app === 'seller' ? 'seller' : 'buyer', redirect: `${home}${st.app === 'admin' ? '' : st.next || (st.app === 'shop' ? '#/' : '')}` };
}

/** The app's link with a one-time code. No session yet: the app opens one with the code and its PKCE verifier. */
function handBack(u, st) {
  const code = crypto.randomBytes(24).toString('base64url');
  db.oauthStates.insert({ id: `gh_${code}`, kind: 'handoff', user_id: u.id, lang: st.lang, challenge: st.challenge, expires_at: Date.now() + HANDOFF_TTL });
  return `${APPS[st.app].home}?code=${code}`;
}
/** Refuses an app that sends no valid PKCE challenge. */
function checkChallenge(challenge) {
  if (!CHALLENGE.test(String(challenge || ''))) throw httpError(400, 'Update the app and try again');
  return String(challenge);
}

/** The apps, after any provider's sign-in in the browser: one-time code + PKCE verifier → { token, user }. */
function handoff({ code, verifier } = {}) {
  const id = `gh_${String(code || '').slice(0, 64)}`;
  const st = code && db.oauthStates.get(id);
  if (st) db.oauthStates.remove(id); // one try only
  if (!st || st.kind !== 'handoff' || st.expires_at < Date.now() || !VERIFIER.test(String(verifier || ''))) throw httpError(400, 'Sign-in link expired. Please try again.');
  const sent = Buffer.from(crypto.createHash('sha256').update(String(verifier)).digest('base64url'));
  const want = Buffer.from(String(st.challenge || ''));
  if (sent.length !== want.length || !crypto.timingSafeEqual(sent, want)) throw httpError(400, 'Sign-in link expired. Please try again.');
  const u = db.users.get(st.user_id);
  if (!u || u.status !== 'active') throw httpError(403, 'This account cannot sign in');
  return createSession(u, st.lang);
}

module.exports = { enabled, knownApp, homeFor, authorizeUrl, callback, handoff, handBack, checkChallenge, CUSTOMER_APPS, SHOP_TERMS, safeNext, _upsertUser: upsertUser };
