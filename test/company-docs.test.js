'use strict';
/* The company's legal details (name, number, place of registration, registered office) on every document Kinan
   issues: customer invoice (HTML + PDF), seller statement, e-mails, search-engine data. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'company-docs-'));
delete process.env.BREVO_API_KEY;
const { companyLines, config } = require('../src/config');

test('company lines', () => {
  assert.deepStrictEqual(companyLines(), ['KINAN COMMERCE LTD', '71-75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom', 'Registered in England and Wales, company no. 17613327']);
  const seo = require('../src/seo');
  const ld = Object.values(seo).find((f) => typeof f === 'function' && /siteJsonLd/.test(f.name || '')) || null;
  if (ld) { const html = ld(); assert.ok(html.includes('"legalName":"KINAN COMMERCE LTD"') && html.includes('17613327') && html.includes('WC2H 9JQ')); }
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'mailer.js'), 'utf8');
  assert.ok(src.includes('config.operator.companyNumber') && src.includes('Registered office'), 'e-mail footer names the company');
  assert.strictEqual(config.operator.registeredIn, 'England and Wales');
});

test('customer invoice (HTML and PDF) and seller statement PDF carry the company details', () => {
  const db = require('../src/db');
  const ops = require('../src/services/admin/ops');
  const { execFileSync } = require('child_process');
  db.users.insert({ id: 'b1', email: 'b@x.com', role: 'buyer', name: 'Mona' });
  db.users.insert({ id: 'u1', email: 's@x.com', role: 'seller' });
  const seller = db.sellers.insert({ id: 's1', user_id: 'u1', status: 'active', shop_name: 'Atlas', commission_pct: 10 });
  const o = db.orders.insert({ id: 'ord_company1', buyer_id: 'b1', seller_id: 's1', status: 'paid', currency: 'USD', total: 20, subtotal: 18, shipping_fee: 2, paid_at: Date.now(), created_at: Date.now(), lines: [{ title: 'Lamp', qty: 1, price: 18 }], shipping_address: { name: 'Mona', country_code: 'GB', city: 'London', line1: '1 St' } });
  const html = ops.invoiceHtml(o);
  for (const t of ['KINAN COMMERCE LTD', '17613327', 'WC2H 9JQ', 'England and Wales']) assert.ok(html.includes(t), `invoice HTML: ${t}`);
  const text = (buf) => { const f = path.join(process.env.DATA_DIR, 'x.pdf'); fs.writeFileSync(f, buf); try { return execFileSync('pdftotext', [f, '-'], { encoding: 'utf8' }); } catch { return null; } };
  const inv = text(ops.invoicePdf(o).body); const st = text(ops.sellerStatementPdf(seller, {}).body);
  if (inv === null) return; // pdftotext not installed here
  for (const [name, t] of [['invoice PDF', inv], ['statement PDF', st]]) for (const want of ['KINAN COMMERCE LTD', '17613327', 'WC2H 9JQ']) assert.ok(t.replace(/\s+/g, ' ').includes(want), `${name}: ${want}`);
});

test('brand stamps match the document and seller verification status', () => {
  const ops = require('../src/services/admin/ops');
  const seller = { id: 'sel_stamp123', status: 'active', shop_name: 'Atlas' };
  const time = Date.now();
  const order = { id: 'ord_stamp123', created_at: time, paid_at: time, currency: 'USD',
    lines: [{ title: 'Lamp', qty: 1, price: 18 }], subtotal: 18, shipping_fee: 2, total: 20 };
  const imageCount = (pdf) => (pdf.toString('latin1').match(/\/Subtype \/Image\b/g) || []).length;
  assert.match(ops.invoiceHtml(order), /kinan-stamp-company\.png/);
  assert.equal(imageCount(ops.invoicePdf(order).body), 2);
  assert.equal(imageCount(ops.sellerStatementPdf(seller).body), 1);
  assert.equal(imageCount(ops.sellerStatementPdf({ ...seller, kyc: { state: 'approved' } }).body), 2);

  const mailer = require('../src/mailer');
  const initialUrl = config.publicBaseUrl;
  config.publicBaseUrl = 'https://kinan.example';
  try {
    assert.match(mailer.layout({ title: 'Order confirmed', stamp: 'shop' }), /kinan-stamp-shop\.png/);
    assert.doesNotMatch(mailer.layout({ title: 'Password reset' }), /kinan-stamp-shop\.png/);
  } finally { config.publicBaseUrl = initialUrl; }
});
