// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * "Continue with Apple" in the browser, for customers: the Kinan Shop website, and the customer apps on Android (on iOS
 * they use the system sheet, src/nativeAuth.js). OAuth 2.0 code flow: state + nonce, the code is exchanged server-side and
 * Apple's ID token is checked against its published keys. The accounts and their rules are those of the iOS sign-in.
 * In the apps it ends with the PKCE hand-back of src/googleAuth.js instead of a cookie.
 *
 * Off until all are set (developer.apple.com → Certificates, Identifiers & Profiles):
 *   APPLE_SERVICE_ID                                   a Services ID grouped with the Shop app's App ID (the first one, if several)
 *   APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY     the Sign in with Apple key
 * Return URL to add to the Services ID: <PUBLIC_BASE_URL>/auth/apple/callback (Apple accepts https only, no localhost)
 */
const crypto = require('crypto');
const db = require('./db');
const { config } = require('./config');
const { httpError, createSession, LANGS } = require('./auth');
const native = require('./nativeAuth');
const { CUSTOMER_APPS, SHOP_TERMS, homeFor: appLink, handBack, checkChallenge, safeNext } = require('./googleAuth');

const STATE_TTL = 10 * 60e3;
const serviceId = () => String(process.env.APPLE_SERVICE_ID || '').split(',')[0].trim();
const redirectUri = () => `${String(config.publicBaseUrl || '').replace(/\/$/, '')}/auth/apple/callback`;
const enabled = () => Boolean(serviceId() && native.appleKeyReady() && redirectUri().startsWith('https://'));
const isApp = (app) => CUSTOMER_APPS.includes(app);
const knownApp = (app) => app === 'shop' || isApp(app);
const homeFor = (app) => (isApp(app) ? appLink(app) : '/');
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function authorizeUrl(app, next, lang, challenge) {
  if (!enabled()) throw httpError(503, 'Sign in with Apple is not set up yet');
  if (!knownApp(app)) throw httpError(400, 'Unknown app');
  const proof = isApp(app) ? { challenge: checkChallenge(challenge) } : {};
  const state = crypto.randomBytes(24).toString('base64url');
  const nonce = crypto.randomBytes(16).toString('base64url');
  db.oauthStates.insert({ id: `ap_${state}`, kind: 'apple', app, nonce, next: safeNext(next), lang: LANGS.includes(lang) ? lang : null, ...proof, expires_at: Date.now() + STATE_TTL });
  // Apple allows the name and email scopes only with form_post: it answers with a POST to the callback
  const q = new URLSearchParams({ client_id: serviceId(), redirect_uri: redirectUri(), response_type: 'code', response_mode: 'form_post', scope: 'name email', state, nonce: sha256(nonce) });
  return `${native.APPLE_ISS}/auth/authorize?${q}`;
}

/** Apple's name for the person, sent once, on the first authorisation: {"name":{"firstName","lastName"},"email"}. */
function nameFrom(user) {
  try { const n = JSON.parse(user).name; return [n.firstName, n.lastName].filter((x) => typeof x === 'string').join(' ').trim(); } catch { return ''; }
}

/** Apple's POST to the callback. Returns { token, redirect } (the website) or { redirect } (an app, or closed by the person). */
async function callback({ code, state, error, user }) {
  const st = state && db.oauthStates.get(`ap_${state}`);
  if (state) db.oauthStates.remove(`ap_${state}`);
  if (!st || st.kind !== 'apple' || st.expires_at < Date.now()) throw httpError(400, 'Sign-in link expired. Please try again.');
  const home = homeFor(st.app);
  if (error || !code) return { redirect: st.app === 'shop' ? '/#/signin' : home };
  try {
    let tokens;
    try { tokens = await native.appleTokens(String(code), serviceId(), redirectUri()); } catch (e) { throw httpError(502, `Sign in with Apple failed: ${e.message}`); }
    const c = await native.verifyJwt(tokens.id_token, { jwksUrl: native.APPLE_JWKS, issuers: [native.APPLE_ISS], audiences: [serviceId()] });
    if (c.nonce !== sha256(st.nonce)) throw httpError(401, 'Sign in with Apple could not be verified');
    const u = native.appleAccount(c, { name: nameFrom(user), lang: st.lang, terms: SHOP_TERMS.includes(st.app) });
    native.keepAppleToken(u, serviceId(), tokens.refresh_token);
    if (isApp(st.app)) return { redirect: handBack(u, st) };
    return { token: createSession(db.users.get(u.id), st.lang).token, role: 'buyer', redirect: `/${st.next || '#/'}` };
  } catch (e) { e.home = home; throw e; }
}

module.exports = { enabled, knownApp, homeFor, authorizeUrl, callback };
