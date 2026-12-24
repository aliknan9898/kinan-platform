'use strict';
/* The Privacy Policy names who receives customer data, and the Arabic page says the same as the English one. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'legal-privacy-'));
process.env.CONTACT_EMAIL = 'help@example.test';
const legal = require('../src/legal');
const count = (html, tag) => (html.match(new RegExp(`<${tag}[ >]`, 'g')) || []).length;
const main = (html) => html.slice(html.indexOf('</nav>'), html.indexOf('</main>'));

test('both languages name every recipient and have the same structure', () => {
  const en = legal.render('/privacy'); const ar = legal.render('/privacy/ar');
  for (const html of [en, ar]) {
    for (const who of ['Render', 'Stripe', 'CJdropshipping', 'AliExpress', 'Alibaba', 'Google', 'Apple', 'Twilio', 'Brevo', 'Meta', 'OpenAI', 'Anthropic', 'Sentry', 'OpenStreetMap', 'KINAN COMMERCE LTD', '17613327', 'help@example.test', 'id="data-deletion"']) assert.ok(html.includes(who), who);
    assert.doesNotMatch(html, /\{\{\w+\}\}|<ins>|\[\[|\]\]/);
  }
  for (const tag of ['h2', 'h3', 'li', 'tr']) assert.strictEqual(count(main(ar), tag), count(main(en), tag), tag);
  assert.match(en, /<html lang="en">/); assert.match(en, /href="\/privacy\/ar"/);
  assert.match(ar, /<html lang="ar" dir="rtl">/); assert.match(ar, /href="\/privacy" lang="en"/);
  assert.match(legal.render('/terms'), /<html lang="en">/);
});

test('only known pages are rendered', () => {
  for (const p of ['/privacy/ar/', '/terms/ar', '/constructor', '/__proto__']) assert.strictEqual(legal.render(p), null, p);
});
