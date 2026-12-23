// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* A new customer confirms the email address with a 6-digit code before the account exists. Temporary data, Brevo faked. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'signup-code-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', BREVO_API_KEY: 'x', MAIL_FROM: 'noreply@kinan.example' });
delete process.env.SIGNUP_EMAIL_CODE;
const mails = []; let down = false; const realFetch = global.fetch;
global.fetch = async (url, o = {}) => {
  if (new URL(url).hostname !== 'api.brevo.com') return realFetch(url, o);
  if (!String(url).endsWith('/smtp/email')) return { ok: false, status: 404, text: async () => '{}' };
  if (down) return { ok: false, status: 401, text: async () => 'Key not found' };
  mails.push(JSON.parse(o.body)); return { ok: true, status: 201, text: async () => '{}', json: async () => ({}) };
};
const auth = require('../src/auth'); const db = require('../src/db'); const emailCode = require('../src/emailCode');
const { server } = require('../src/server');
let base;
async function api(method, p, body, lang = 'en') {
  const r = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json', 'X-Kinan-Lang': lang }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const ask = (email, lang) => api('POST', '/api/auth/email/start', { email, lang });
const join = (email, code, more = {}) => api('POST', '/api/auth/register', { role: 'buyer', email, password: 'buyerpass1', name: 'Lina', ...(code === undefined ? {} : { code }), ...more });
const codeOf = (email) => mails.filter((m) => m.to[0].email === email && /verification code|رمز التحقق/.test(m.subject)).at(-1).textContent.match(/\d{6}/)[0];
const other = (code) => String((Number(code) + 1) % 1e6).padStart(6, '0');
const doc = () => db.oauthStates.all((x) => x.kind === 'signup_email').at(-1);
const at = async (ms, fn) => { const real = Date.now; Date.now = () => real() + ms; try { return await fn(); } finally { Date.now = real; } };
let ips = 0; const start = (email) => emailCode.start({ email, lang: 'en', ip: `10.0.0.${++ips}` });

test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());

test('off by default: signing up works as before, and no code can be asked for', async () => {
  assert.strictEqual((await api('GET', '/api/config/public')).body.signup_email_code, false);
  assert.strictEqual((await ask('off@x.com')).status, 404);
  const r = await join('off@x.com'); assert.strictEqual(r.status, 201);
  assert.strictEqual(db.users.get(r.body.id).email_verified_at, undefined);
});

test('on: no account without the right code; the code works once and is stored only as a hash', async () => {
  process.env.SIGNUP_EMAIL_CODE = '1';
  assert.strictEqual((await api('GET', '/api/config/public')).body.signup_email_code, true);
  const none = await join('lina@x.com'); assert.deepStrictEqual([none.status, none.body.code], [428, 'email_code_required']);
  const s = await ask('Lina@X.com', 'ar'); assert.deepStrictEqual([s.status < 300, s.body.expires_in, s.body.resend_in], [true, 600, 60]);
  const code = codeOf('lina@x.com'); assert.match(mails.at(-1).subject, /رمز التحقق/);
  assert.ok(!JSON.stringify(s.body).includes(code)); assert.ok(!JSON.stringify([doc(), db.mail.all()]).includes(code));
  assert.strictEqual((await join('lina@x.com', other(code))).body.error, 'That code is not right');
  assert.strictEqual((await join('someone@x.com', code)).status, 400, 'the code of another address');
  assert.strictEqual((await join('lina@x.com', code, { password: 'short' })).status, 400, 'does not spend the code');
  assert.ok(!db.users.find((u) => u.email === 'lina@x.com' || u.email === 'someone@x.com'));
  const ok = await join('lina@x.com', code); assert.strictEqual(ok.status, 201, JSON.stringify(ok.body));
  assert.ok(db.users.get(ok.body.id).email_verified_at > 0);
  assert.strictEqual((await api('POST', '/api/auth/login', { email: 'lina@x.com', password: 'buyerpass1', app: 'shop' })).status < 300, true);
  assert.throws(() => emailCode.use('lina@x.com', code), /expired/, 'once');
  assert.strictEqual((await ask('lina@x.com')).status, 409, 'already a customer');
  assert.strictEqual((await ask('boss@x.com')).status, 409, 'the owner'); assert.strictEqual((await ask('nope')).status, 400);
});

test('5 wrong tries end a code; it ends after 10 minutes', async () => {
  await start('tries@x.com'); const code = codeOf('tries@x.com');
  for (let i = 0; i < 5; i++) assert.throws(() => emailCode.use('tries@x.com', other(code)), /not right/);
  assert.throws(() => emailCode.use('tries@x.com', code), (e) => e.status === 429);
  await start('late@x.com'); const c2 = codeOf('late@x.com');
  await at(10 * 60e3 + 1000, () => assert.throws(() => emailCode.use('late@x.com', c2), /expired/));
  emailCode.use('late@x.com', c2);
});

test('one email a minute and 5 an hour per address, 20 an hour per network, and two requests at once send one', async () => {
  const n = mails.length; const both = await Promise.allSettled([start('twice@x.com'), start('twice@x.com')]);
  assert.deepStrictEqual(both.map((x) => x.status), ['fulfilled', 'rejected']); assert.strictEqual(mails.length, n + 1);
  const first = codeOf('twice@x.com');
  for (let i = 1; i < 5; i++) await at(i * 61e3, () => start('twice@x.com'));
  assert.notStrictEqual(codeOf('twice@x.com'), undefined); if (codeOf('twice@x.com') !== first) assert.throws(() => emailCode.use('twice@x.com', first), /not right/, 'a new code replaces the old one');
  await at(15 * 60e3, async () => { require('../src/server').cleanup?.(); await assert.rejects(start('twice@x.com'), (e) => e.status === 429 && /hour/.test(e.message)); });
  for (let i = 0; i < 20; i++) await emailCode.start({ email: `n${i}@x.com`, ip: '10.9.9.9' });
  await assert.rejects(emailCode.start({ email: 'n20@x.com', ip: '10.9.9.9' }), (e) => e.status === 429 && /network/.test(e.message));
});

test('when the email cannot be sent the person is told, and can ask again at once', async () => {
  down = true; await assert.rejects(start('retry@x.com'), (e) => e.status === 502 && !/\d{6}/.test(e.message));
  down = false; await start('retry@x.com'); emailCode.use('retry@x.com', codeOf('retry@x.com'));
});

test('sellers and Kinan Libya sign up as before', async () => {
  assert.strictEqual((await join('s@x.com', undefined, { role: 'seller', accept_terms: true, shop_name: 'S' })).status, 201);
  assert.strictEqual((await join('ly@x.com', undefined, { app: 'libya' })).status, 201);
});
