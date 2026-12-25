// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Sign-in from the KINAN native apps (Shop, Seller, Ship, Admin) with Google, and from the customer apps (Shop, Reels, Ship) with Apple.
 * The app signs in with the provider's own SDK and sends Kinan the ID token; Kinan checks the token's signature against
 * the provider's published keys (JWKS), its issuer, audience (our app ids), expiry and, for Apple, the nonce — then
 * signs the person in with a normal Kinan session (Bearer token). The body's `app` picks that app's account rules:
 * Seller signs existing sellers in only, Admin accepts only the owner's allowlisted Gmail (staff use passwords), and the
 * owner (OWNER_EMAIL, Google-verified) reaches the same single identity from every app.
 *
 * Off until configured:
 *   Google: GOOGLE_IOS_CLIENT_ID and/or GOOGLE_ANDROID_CLIENT_ID (GOOGLE_CLIENT_ID, the web client, is accepted too)
 *   Apple:  APPLE_BUNDLE_ID (the bundle ids of the iOS apps, comma-separated, the Shop's first:
 *           shop.kinan.app,shop.kinan.reels,shop.kinan.ship). For token revocation on account deletion (Apple asks apps to do
 *           this) also APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY (the .p8 key, PEM text).
 */
const crypto = require('crypto');
const db = require('./db');
const { config } = require('./config');
const { httpError, createSession, ownerEmail, isStaff, LANGS } = require('./auth');

const GOOGLE_JWKS = 'https://www.googleapis.com/oauth2/v3/certs';
const APPLE_JWKS = 'https://appleid.apple.com/auth/keys';
const APPLE_ISS = 'https://appleid.apple.com';

// Each may list several ids (comma-separated): every KINAN app (Shop, Seller, Ship, Admin) has its own iOS client id.
const googleAudiences = () => [process.env.GOOGLE_IOS_CLIENT_ID, process.env.GOOGLE_ANDROID_CLIENT_ID, config.googleClientId].flatMap((x) => String(x || '').split(',')).map((x) => x.trim()).filter(Boolean);
const googleEnabled = () => Boolean(process.env.GOOGLE_IOS_CLIENT_ID || process.env.GOOGLE_ANDROID_CLIENT_ID);
const list = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
/** The iOS apps that may sign in with Apple (bundle ids; public, in /api/config/public). The first is the Shop app. */
const appleApps = () => list(process.env.APPLE_BUNDLE_ID);
const appleAudiences = () => [...appleApps(), ...list(process.env.APPLE_SERVICE_ID)];
const appleEnabled = () => appleApps().length > 0;
/** The team's Sign in with Apple key is set: needed for the browser flow (src/appleAuth.js) and for revoking on deletion. */
const appleKeyReady = () => Boolean(process.env.APPLE_TEAM_ID && process.env.APPLE_KEY_ID && process.env.APPLE_PRIVATE_KEY);

// ---------- JWT checks ----------
const jwksCache = new Map(); // url → { at, keys }
async function jwks(url, force = false) {
  const hit = jwksCache.get(url);
  if (hit && !force && Date.now() - hit.at < 3600e3) return hit.keys;
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw httpError(502, 'The sign-in service did not answer');
  const j = await r.json();
  const keys = Array.isArray(j.keys) ? j.keys : [];
  jwksCache.set(url, { at: Date.now(), keys });
  return keys;
}

/** Verify an RS256 JWT against a JWKS; returns its claims or throws 401. */
async function verifyJwt(token, { jwksUrl, issuers, audiences }, now = Date.now()) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw httpError(400, 'Invalid sign-in token');
  let head; let claims;
  try { head = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')); claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')); } catch { throw httpError(400, 'Invalid sign-in token'); }
  if (head.alg !== 'RS256' || !head.kid) throw httpError(401, 'Sign-in token not accepted');
  let key = (await jwks(jwksUrl)).find((k) => k.kid === head.kid);
  if (!key) key = (await jwks(jwksUrl, true)).find((k) => k.kid === head.kid); // keys rotate: refresh once
  if (!key) throw httpError(401, 'Sign-in token not accepted');
  const ok = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), crypto.createPublicKey({ key, format: 'jwk' }), Buffer.from(parts[2], 'base64url'));
  if (!ok) throw httpError(401, 'Sign-in token not accepted');
  if (!issuers.includes(claims.iss)) throw httpError(401, 'Sign-in token from an unknown issuer');
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.some((a) => audiences.includes(a))) throw httpError(401, 'Sign-in token was issued for another app');
  if (!(Number(claims.exp) * 1000 > now - 60e3)) throw httpError(401, 'Sign-in token expired — please try again');
  if (claims.iat && Number(claims.iat) * 1000 > now + 5 * 60e3) throw httpError(401, 'Sign-in token not accepted');
  return claims;
}
const verified = (v) => v === true || v === 'true';

// ---------- Google ----------
// The native app that asks: its Google account rules (see src/googleAuth.js APPS). Unknown or missing → the Shop app.
const NATIVE_APPS = { shop: 'shop', seller: 'seller_app', ship: 'ship', admin: 'admin' };
async function google({ id_token, app, lang } = {}) {
  if (!googleEnabled()) throw httpError(503, 'Google sign-in for the app is not set up yet');
  const c = await verifyJwt(id_token, { jwksUrl: GOOGLE_JWKS, issuers: ['accounts.google.com', 'https://accounts.google.com'], audiences: googleAudiences() });
  if (!c.email || !verified(c.email_verified)) throw httpError(403, 'Your Google email address is not verified');
  // Same rules as the website's Google sign-in (owner protection, linking an existing customer account by email)
  const u = require('./googleAuth')._upsertUser(c, NATIVE_APPS[app] || 'shop', LANGS.includes(lang) ? lang : null);
  return session(u, lang);
}

// ---------- Apple ----------
const SHIP_APP = 'shop.kinan.ship';
async function apple({ identity_token, nonce, name, authorization_code, lang } = {}) {
  if (!appleEnabled()) throw httpError(503, 'Sign in with Apple is not set up yet');
  if (!nonce) throw httpError(400, 'Missing nonce');
  const c = await verifyJwt(identity_token, { jwksUrl: APPLE_JWKS, issuers: [APPLE_ISS], audiences: appleAudiences() });
  // The app hands Apple the SHA-256 of its nonce; Apple puts that hash in the token
  const want = crypto.createHash('sha256').update(String(nonce)).digest('hex');
  if (c.nonce !== want && c.nonce !== String(nonce)) throw httpError(401, 'Sign in with Apple could not be verified');
  const client = [c.aud].flat().find((a) => appleAudiences().includes(a)); // the app that asked, as signed by Apple
  const u = appleAccount(c, { name, lang, terms: client !== SHIP_APP }); // Ship shows no shop terms at sign-in (as with Google)
  if (authorization_code && appleKeyReady()) {
    try { keepAppleToken(u, client, (await appleTokens(String(authorization_code), client)).refresh_token); } catch (e) { console.warn('[apple] code exchange:', e.message); }
  }
  return session(u, lang);
}

/** Find or create the customer of a verified Apple identity (its token's claims). */
function appleAccount(c, { name, lang, terms }) {
  const email = c.email && verified(c.email_verified ?? true) ? String(c.email).toLowerCase() : null;
  let u = db.users.find((x) => x.apple_sub === c.sub);
  if (u && u.role !== 'buyer') throw httpError(403, 'This Apple ID is linked to a staff account');
  if (!u && email) {
    if (ownerEmail(email)) throw httpError(409, 'This email signs in with Google — tap “Continue with Google”');
    const same = db.users.all((x) => x.email === email);
    if (same.some((x) => isStaff(x))) throw httpError(403, 'Staff accounts must sign in with email and password');
    u = same.find((x) => x.role === 'buyer');
    if (u) { require('./auth').secureFirstLink(u); u = db.users.update(u.id, { apple_sub: c.sub }); }
  }
  if (!u) {
    // Apple sends the name only the first time, beside the token (not in it)
    const nm = String(name || '').trim().slice(0, 80) || (email && !/privaterelay\.appleid\.com$/i.test(email) ? email.split('@')[0] : 'Kinan customer');
    u = db.users.insert({ email, name: nm, role: 'buyer', status: 'active', pass: null, apple_sub: c.sub, apple_relay: Boolean(email && /privaterelay\.appleid\.com$/i.test(email)), lang: LANGS.includes(lang) ? lang : null, ...(terms ? { terms: require('./services/accounts/identity').consent('apple') } : {}) });
    if (email) require('./services/accounts/identity').joined(u).catch((e) => console.error('[identity]', e.message));
  }
  return u;
}
/** Keep Apple's refresh token so the authorisation can be revoked when the customer deletes the account. A token works only
 *  for the client that got it: the first app's is in apple_refresh_token, the others' in apple_refresh_tokens by client id. */
function keepAppleToken(u, client, token) {
  if (!token) return;
  db.users.update(u.id, client === appleApps()[0] ? { apple_refresh_token: token } : { apple_refresh_tokens: { ...u.apple_refresh_tokens, [client]: token } });
}

function session(u, lang) {
  const { token, user } = createSession(db.users.get(u.id), lang);
  return { token, user };
}

/** Apple's client secret: an ES256 JWT signed with the team's Sign in with Apple key, valid 5 minutes. */
function appleClientSecret(client, now = Date.now()) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const head = b64({ alg: 'ES256', kid: process.env.APPLE_KEY_ID });
  const body = b64({ iss: process.env.APPLE_TEAM_ID, iat: Math.floor(now / 1000), exp: Math.floor(now / 1000) + 300, aud: APPLE_ISS, sub: client });
  const key = crypto.createPrivateKey(String(process.env.APPLE_PRIVATE_KEY).replace(/\\n/g, '\n'));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}
/** Trade an authorisation code for Apple's tokens. `redirect_uri` only for a code from the browser flow. */
async function appleTokens(code, client, redirectUri) {
  const r = await fetch(`${APPLE_ISS}/auth/token`, {
    method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: client, client_secret: appleClientSecret(client), ...(redirectUri ? { redirect_uri: redirectUri } : {}) })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}
/** Account deletion: revoke the Apple authorisation of every app the customer used (best effort). True when all were. */
async function appleRevoke(user) {
  const u = db.users.get(user.id) || user;
  if (!appleKeyReady()) return false;
  const tokens = Object.entries(u.apple_refresh_tokens || {});
  if (u.apple_refresh_token) tokens.unshift([appleApps()[0], u.apple_refresh_token]);
  const done = await Promise.allSettled(tokens.map(([client, token]) => revokeOne(client, token)));
  for (const d of done) if (d.status === 'rejected') console.warn('[apple] revoke:', d.reason.message);
  return done.length > 0 && done.every((d) => d.status === 'fulfilled' && d.value);
}
async function revokeOne(client, token) {
  const r = await fetch(`${APPLE_ISS}/auth/revoke`, {
    method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: client, client_secret: appleClientSecret(client), token, token_type_hint: 'refresh_token' })
  });
  return r.ok;
}

module.exports = { google, apple, appleAccount, keepAppleToken, appleTokens, appleKeyReady, APPLE_ISS, APPLE_JWKS, appleRevoke, googleEnabled, appleEnabled, appleApps, verifyJwt, _jwksCache: jwksCache };
