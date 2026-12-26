// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Sign-up, sign-in (password, phone, Google, Apple), sessions, the Kinan ID, profile photo, push devices and presence. */
const { config } = require('../config');
const db = require('../db');
const auth = require('../auth');
const google = require('../googleAuth');
const phoneAuth = require('../phoneAuth');
const growth = require('../services/growth');
const { httpError } = auth;
const { readJson, setSession, sendPdf } = require('../http/respond');
const { clientIp, throttle, recordFailure, reqLang, appLang, throttleLight, resetUrl } = require('../http/request');
const { r, BUYER, SELLER, STAFF } = require('../http/router');

// Sign-ups: at most 30 accounts per IP per hour (slows down spam without blocking families or offices)
const signups = new Map();
r('POST', '/api/auth/register', null, async ({ req }) => {
  const ip = clientIp(req); const now = Date.now();
  const list = (signups.get(ip) || []).filter((t) => now - t < 3600e3);
  if (list.length >= 30) throw httpError(429, 'Too many new accounts from this network — try again later');
  const b = await readJson(req); if (b.code) throttle(ip);
  let out; try { out = auth.register({ ...b, lang: reqLang(req), ip: ip }); } catch (e) { if (e.code === 'email_code_wrong') recordFailure(ip); throw e; }
  list.push(now); signups.set(ip, list);
  if (signups.size > 5000) for (const [k, v] of signups) if (!v.some((t) => now - t < 3600e3)) signups.delete(k);
  if (out?.role === 'seller' || out?.user?.role === 'seller') {
    require('../push').telegram(`🏪 New seller signed up — approve them in the admin dashboard\n${config.publicBaseUrl}/admin`);
    try { require('../services/adminNotifications').notify({ type: 'task', priority: 'warning', title: 'New seller to approve', message: 'A seller signed up and is waiting for approval.', action_url: '/admin#section/sellers', key: 'sellers:new' }); } catch { /* optional */ }
  }
  return out;
});
// The code that confirms a new customer's email address (off unless SIGNUP_EMAIL_CODE=1, see emailCode.js)
r('POST', '/api/auth/email/start', null, async ({ req }) => {
  const ip = clientIp(req); throttle(ip); const b = await readJson(req);
  return require('../emailCode').start({ email: auth.checkNewEmail(b.email, 'buyer'), lang: b.lang || reqLang(req), ip });
});
// Sign in with a phone number (code by SMS or WhatsApp) — customers
r('POST', '/api/auth/phone/start', null, async ({ req }) => { throttle(clientIp(req)); const b = await readJson(req); return phoneAuth.start({ phone: b.phone, channel: b.channel, lang: b.lang || reqLang(req) }); });
r('POST', '/api/auth/phone/verify', null, async ({ req, res }) => {
  throttle(clientIp(req)); const b = await readJson(req);
  let out; try { out = await phoneAuth.verify({ phone: b.phone, code: b.code, name: b.name, app: b.app, lang: b.lang || reqLang(req) }); } catch (e) { if (e.status === 400) recordFailure(clientIp(req)); throw e; }
  setSession(res, out.token, 'buyer');
  if (out.created) { try { require('../push').telegram(`👤 New customer signed up with a phone number (${String(out.user.phone).slice(0, 4)}…)`); } catch { /* optional */ } }
  return { token: out.token, user: auth.publicUser(out.user), created: out.created }; // token: for the apps (Bearer); the site uses the cookie
});
// Google and Apple sign-in from the native apps (ID token from the provider's SDK → Kinan session). Off until configured.
r('POST', '/api/auth/google/native', null, async ({ req }) => {
  throttle(clientIp(req)); const b = await readJson(req);
  try { return await require('../nativeAuth').google({ id_token: b.id_token, app: b.app, lang: b.lang || reqLang(req) }); } catch (e) { if ([400, 401].includes(e.status)) recordFailure(clientIp(req)); throw e; }
});
r('POST', '/api/auth/apple', null, async ({ req }) => {
  throttle(clientIp(req)); const b = await readJson(req);
  try { return await require('../nativeAuth').apple({ identity_token: b.identity_token, nonce: b.nonce, name: b.name, authorization_code: b.authorization_code, lang: b.lang || reqLang(req) }); } catch (e) { if ([400, 401].includes(e.status)) recordFailure(clientIp(req)); throw e; }
});
// The apps: finish a sign-in in the browser (Google, Facebook or Apple; see src/googleAuth.js). Bearer token only, no cookie.
r('POST', '/api/auth/google/handoff', null, async ({ req }) => {
  throttle(clientIp(req));
  const b = await readJson(req);
  try { return google.handoff({ code: b.code, verifier: b.verifier }); } catch (e) { recordFailure(clientIp(req)); throw e; }
});
r('POST', '/api/auth/login', null, async ({ req, res }) => {
  throttle(clientIp(req));
  const { email, password, app } = await readJson(req);
  const which = app || (auth.sellerContext(req) ? 'seller' : undefined);
  let out;
  try { out = auth.login(email, password, which, appLang(req)); } catch (e) {
    if (e.status === 401) recordFailure(clientIp(req));
    // a failed sign-in to an employee account goes into that employee's activity log (no password is stored)
    const employee = auth.usersByEmail(email).find((u) => u.role === 'operator');
    if (employee) req.auditStaffUser = employee;
    throw e;
  }
  setSession(res, out.token, which === 'seller' || (!which && out.user.role === 'seller') ? 'seller' : 'buyer');
  if (out.user.role === 'operator') req.auditStaffUser = out.user;
  return out;
});
r('POST', '/api/auth/logout', null, async ({ req, res }) => {
  const t = auth.tokenFromRequest(req);
  const user = t && auth.authenticate(req);
  if (user?.role === 'operator') req.auditStaffUser = user;
  if (t) auth.logout(t);
  res.setHeader('Set-Cookie', `${auth.sellerContext(req) ? 'ssid' : 'sid'}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
  return { ok: true };
});
// One account for the shop and the Seller Center: what the person signed in to the other app needs, and entering (services/identity.js)
r('GET', '/api/auth/app-access', null, async ({ req, url }) => { throttleLight(req); const app = String(url.searchParams.get('app') || ''); return require('../services/identity').accessView(auth.otherAppUser(req, app), app); });
r('POST', '/api/auth/app-access', null, async ({ req, res }) => {
  throttle(clientIp(req)); const b = await readJson(req); const app = String(b.app || '');
  let out;
  try { out = require('../services/identity').openApp(auth.otherAppUser(req, app), app, b, { ip: clientIp(req), canCreate: require('../services/appControl').status().signups !== false }); } catch (e) { if (e.code === 'link_password') recordFailure(clientIp(req)); throw e; }
  setSession(res, out.token, app === 'seller' ? 'seller' : 'buyer');
  if (out.created && app === 'seller') { try { require('../services/adminNotifications').notify({ type: 'task', priority: 'warning', title: 'New seller to approve', message: 'A seller signed up and is waiting for approval.', action_url: '/admin#section/sellers', key: 'sellers:new' }); } catch { /* optional */ } }
  return out;
});
// The person's Kinan ID, the warehouse addresses that carry it, and the stamped welcome letter
const myId = async ({ user }) => { const u = require('../services/identity').ensure(user); return { kinan_id: u?.kinan_id || null, warehouses: u?.kinan_id ? await require('../services/customerWarehouses').addressesFor(u.kinan_id) : [] }; };
r('GET', '/api/buyer/kinan-id', BUYER, myId);
r('GET', '/api/seller/kinan-id', SELLER, myId);
r('GET', '/api/buyer/welcome-letter', BUYER, async ({ user, res }) => { const u = require('../services/identity').ensure(user); if (!u?.kinan_id) throw httpError(404, 'Not found'); sendPdf(res, require('../services/welcomeDocs').customerLetter(u)); });
r('GET', '/api/seller/welcome-letter', SELLER, async ({ seller, res }) => sendPdf(res, require('../services/welcomeDocs').sellerLetter(seller)));
// Forgot / reset password. Always answers OK so nobody can probe which emails have accounts.
r('POST', '/api/auth/forgot', null, async ({ req }) => {
  throttle(clientIp(req)); recordFailure(clientIp(req)); // every request counts towards the limit
  const { email, app } = await readJson(req);
  // The email may have a customer and a seller account: reset the one for the app it was asked from (else each)
  const all = auth.usersByEmail(email).filter((x) => x.status === 'active');
  const role = auth.APP_ROLE[app]; const mine = role ? all.filter((x) => x.role === role) : [];
  for (const u of mine.length ? mine : all) await require('../notify').passwordReset(u, resetUrl(auth.createResetToken(u), u.role));
  return { ok: true, email_enabled: require('../mailer').enabled() };
});
r('POST', '/api/auth/reset', null, async ({ req, res }) => {
  throttle(clientIp(req));
  const { token, password } = await readJson(req);
  let out;
  try { out = auth.resetPassword(token, password); } catch (e) { recordFailure(clientIp(req)); throw e; }
  setSession(res, out.token, out.user.role);
  return out;
});
// Own profile photo, shown in the Admin header
r('GET', '/api/me/photo', [...STAFF, 'operator', 'ly_staff'], async ({ user }) => require('../services/account').photoOf(user));
r('POST', '/api/me/photo', [...STAFF, 'operator', 'ly_staff'], async ({ req, user }) => require('../services/account').savePhoto(user, await readJson(req)));
r('GET', '/api/me', auth.ROLES, async ({ req, user }) => {
  // Invited by a friend (?ref= link, kept in a cookie): link the new customer to them once
  const full = user.role === 'buyer' ? db.users.get(user.id) : null;
  if (full && !full.referred_by && !full.ref_checked && Date.now() - (full.created_at || 0) < 3600e3) {
    const m = (req.headers.cookie || '').match(/(?:^|;\s*)kinan_ref=([A-Za-z0-9_-]{3,24})/);
    if (m) { growth.attachReferrer(full, m[1]); db.users.update(full.id, { ref_checked: true }); }
  }
  return user;
});
r('GET', '/api/push/key', null, async () => ({ key: require('../push').vapid().publicKey }));
r('POST', '/api/push/subscribe', auth.ROLES, async ({ req, user }) => require('../push').subscribe(user, await readJson(req)));
r('POST', '/api/push/unsubscribe', auth.ROLES, async ({ req, user }) => require('../push').unsubscribe(user, (await readJson(req)).endpoint));
// Native app notifications (Expo push tokens)
r('POST', '/api/push/devices', auth.ROLES, async ({ req, user }) => require('../push').registerDevice(user, await readJson(req)));
r('DELETE', '/api/push/devices', auth.ROLES, async ({ req, user }) => require('../push').removeDevice(user, (await readJson(req)).token));
// The bell of each app: personal notifications and messages from Kinan. In the Seller Center it is the shop's bell
const bellOwner = (user, app) => { try { return db.users.get(app === 'seller' ? auth.requireRole(user, 'seller').seller.user_id : user.id) || user; } catch { return user; } };
r('GET', '/api/notifications', auth.ROLES, async ({ url, user }) => { const app = url.searchParams.get('app') || 'shop'; return require('../services/notificationCenter').inbox(bellOwner(user, app), app, { limit: url.searchParams.get('limit') }); });
r('POST', '/api/notifications/read', auth.ROLES, async ({ req, user }) => { const b = await readJson(req); const app = String(b.app || 'shop'); return require('../services/notificationCenter').markRead(bellOwner(user, app), app, b.id ? String(b.id) : null); });
// Live visitors (Kinan Shop / Seller Center heartbeats)
r('POST', '/api/presence', null, async ({ req }) => ({ ok: require('../services/presence').ping(await readJson(req).catch(() => ({}))) }));
