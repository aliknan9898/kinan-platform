// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * A new Kinan Shop customer who signs up with a password proves the email address first: a 6-digit code by email.
 * OFF unless SIGNUP_EMAIL_CODE=1 and email is set up: while email does not arrive, nobody could create an account.
 * Safety, as for the SMS codes (phoneAuth.js): only a hash of the code is stored, it lasts 10 minutes and works once,
 * 5 wrong tries end it, one email a minute and 5 an hour per address, 20 an hour per network.
 * Not asked: sellers (an admin approves them), Kinan Libya, Google / Apple / Facebook / phone sign-in.
 */
const crypto = require('crypto');
const db = require('./db');
const mailer = require('./mailer');

const HOUR = 3600e3; const TTL = 10 * 60e3; const TRIES = 5; const GAP = 60e3; const PER_HOUR = 5; const PER_IP = 20;
const fail = (status, message, code) => Object.assign(new Error(message), { status, code });
const enabled = () => process.env.SIGNUP_EMAIL_CODE === '1' && mailer.enabled();
const pepper = () => process.env.SESSION_SECRET || process.env.APP_SECRET || 'kinan-email';
const hash = (s) => crypto.createHmac('sha256', pepper()).update(`signup-email:${s}`).digest('hex');
const norm = (email) => String(email || '').trim().toLowerCase();
const docId = (email) => `em_${hash(email).slice(0, 40)}`;
const byIp = new Map();

function countIp(ip) {
  const now = Date.now(); const list = (byIp.get(ip) || []).filter((t) => now - t < HOUR);
  if (list.length >= PER_IP) throw fail(429, 'Too many codes from this network — try again in an hour');
  byIp.set(ip, [...list, now]);
  if (byIp.size > 5000) for (const [k, v] of byIp) if (!v.some((t) => now - t < HOUR)) byIp.delete(k);
}

/** Email a code to an address that may open an account (the caller has checked that). */
async function start({ email, lang, ip }) {
  if (!enabled()) throw fail(404, 'Email codes are not switched on');
  const to = norm(email); const id = docId(to); const now = Date.now(); const prev = db.oauthStates.get(id);
  const sent = (prev?.sent || []).filter((t) => now - t < HOUR);
  if (sent.length && now - sent[sent.length - 1] < GAP) throw fail(429, 'Please wait a minute before asking for a new code');
  if (sent.length >= PER_HOUR) throw fail(429, 'Too many codes for this email — try again in an hour');
  countIp(ip);
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0'); const code_hash = hash(`${to}:${code}`);
  // Kept before the email leaves, so two requests at once send one. Kept an hour, for the hourly limit; the code itself ends sooner
  const doc = { kind: 'signup_email', code_hash, tries: 0, sent: [...sent, now], code_expires_at: now + TTL, expires_at: now + HOUR };
  if (prev) db.oauthStates.update(id, doc); else db.oauthStates.insert({ id, ...doc });
  const rec = await require('./notify').sendVerificationCodeEmail({ to, code, lang, minutes: TTL / 60e3 });
  if (rec?.status !== 'sent') {
    // Nothing arrived: the person can try again at once (the limit per network still counts)
    if (db.oauthStates.get(id)?.code_hash === code_hash) db.oauthStates.update(id, { code_hash: null, sent });
    throw fail(502, 'The code could not be sent. Please try again, or continue with Google.');
  }
  return { sent: true, expires_in: TTL / 1000, resend_in: GAP / 1000 };
}

/** Throws unless `code` is the live code of this address. A right code works once. No await in here: tries cannot run side by side. */
function use(email, code) {
  const to = norm(email); const c = String(code || '').replace(/\D/g, '');
  if (!c) throw fail(428, 'Confirm your email with the code we send you. Refresh the page and try again.', 'email_code_required');
  if (c.length !== 6) throw fail(400, 'Enter the 6-digit code', 'email_code_wrong');
  const id = docId(to); const st = db.oauthStates.get(id);
  if (!st || st.kind !== 'signup_email' || !st.code_hash || st.code_expires_at < Date.now()) throw fail(400, 'This code has expired — ask for a new one', 'email_code_wrong');
  if (st.tries >= TRIES) throw fail(429, 'Too many wrong codes — ask for a new one', 'email_code_wrong');
  db.oauthStates.update(id, { tries: st.tries + 1 });
  if (!crypto.timingSafeEqual(Buffer.from(st.code_hash), Buffer.from(hash(`${to}:${c}`)))) throw fail(400, 'That code is not right', 'email_code_wrong');
  db.oauthStates.update(id, { code_hash: null });
}

module.exports = { enabled, start, use };
