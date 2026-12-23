// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* What Gmail reads for the inbox list: the welcome code, the buyer's order, the seller's sale. Temporary data, Brevo faked. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'inbox-')); delete process.env.STRIPE_SECRET_KEY;
Object.assign(process.env, { PUBLIC_BASE_URL: 'https://kinan.example', BREVO_API_KEY: 'x', MAIL_FROM: 'noreply@kinan.example', SALE_CURRENCY: 'usd' });
const mails = [];
global.fetch = async (url, o = {}) => { if (String(url).endsWith('/smtp/email')) mails.push(JSON.parse(o.body)); return { ok: true, status: 201, text: async () => '{}', json: async () => ({}) }; };
const db = require('../src/db'); const notify = require('../src/notify'); const mailer = require('../src/mailer');

const to = (email) => mails.find((m) => m.to[0].email === email);
const data = (m) => { const all = [...m.htmlContent.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)]; assert.strictEqual(all.length, 1); assert.ok(m.htmlContent.indexOf('ld+json') < m.htmlContent.indexOf('</head>')); return JSON.parse(all[0][1]); };
const user = (email, role, lang) => db.users.insert({ email, role, lang, name: 'Noor', status: 'active' });

test('a purchase: the order for the buyer, in the currency paid; a sale: a button only, never a purchase of the seller', async () => {
  const buyer = user('b@x.com', 'buyer', 'ar'); const s1 = user('s1@x.com', 'seller', 'ar'); const s2 = user('s2@x.com', 'seller', 'en');
  const shop = (u) => db.sellers.insert({ user_id: u.id, shop_name: 'S', status: 'approved' }).id;
  const evil = 'Lamp </script><script>alert(1)</script>';
  const o = db.orders.insert({ buyer_id: buyer.id, status: 'paid', paid_at: Date.UTC(2026, 11, 23), currency: 'usd', total: 30, charge: { currency: 'eur', rate: 0.5, total: 15 },
    shipping_address: { name: 'Secret Name', line1: 'Secret Street 9', city: 'Valletta', country: 'MT' },
    lines: [{ seller_id: shop(s1), title: evil, qty: 2, price: 10, listing_id: 'lst_1', image: 'https://img.example/a.jpg' }, { seller_id: shop(s2), title: 'Cup', qty: 1, price: 10 }] });
  notify.orderPaid(o);
  for (let i = 0; i < 100 && !(to('b@x.com') && to('s1@x.com') && to('s2@x.com')); i++) await new Promise((r) => setTimeout(r, 20));
  const ref = o.id.slice(-8).toUpperCase(); const url = `https://kinan.example/#/orders/${o.id}`;
  const d = data(to('b@x.com'));
  assert.deepStrictEqual([d['@type'], d.orderNumber, d.orderStatus, d.orderDate, d.merchant.name, d.price, d.priceCurrency], ['Order', ref, 'http://schema.org/OrderProcessing', '2026-12-23T00:00:00.000Z', 'Kinan', '15.00', 'EUR']);
  assert.deepStrictEqual(d.acceptedOffer.map((x) => [x.itemOffered.name, x.price, x.priceCurrency, x.eligibleQuantity.value]), [[evil, '5.00', 'EUR', 2], ['Cup', '5.00', 'EUR', 1]]);
  assert.deepStrictEqual([d.acceptedOffer[0].itemOffered.url, d.acceptedOffer[0].itemOffered.image, d.acceptedOffer[1].itemOffered.url], ['https://kinan.example/p/lst_1', 'https://img.example/a.jpg', undefined]);
  // The same card inside the email: photo, status, date, number, amount and both buttons
  const html = to('b@x.com').htmlContent; const s2html = to('s2@x.com').htmlContent;
  for (const part of ['src="https://img.example/a.jpg"', 'عدد القطع: 3 · من Kinan', '>تم الطلب<', '23 ديسمبر 2026', `<bdi>${ref}</bdi>`, '<bdi>€15.00</bdi>', `href="${url}"`, '>عرض الطلب<', 'href="https://kinan.example/p/lst_1"', '>عرض المنتج<']) assert.ok(html.includes(part), part);
  for (const part of ['1 item from Kinan', '>New order<', '23 December 2026', '<bdi>$10.00</bdi>', '>View order<', 'icon-seller-192.png']) assert.ok(s2html.includes(part), part);
  assert.ok(!/View item|Lamp|Secret/.test(s2html), 'only their own items, no button without a product page, no address');
  assert.deepStrictEqual(d.potentialAction, { '@type': 'ViewAction', url });
  assert.ok(!/Secret/.test(JSON.stringify(d)), 'no address in it'); assert.ok(!to('b@x.com').htmlContent.includes('<script>alert'), 'a title cannot open a script');
  for (const [mail, name] of [['s1@x.com', 'عرض الطلب'], ['s2@x.com', 'View order']]) {
    const sale = data(to(mail));
    assert.deepStrictEqual([sale['@type'], sale.potentialAction.name, sale.potentialAction.target], ['EmailMessage', name, 'https://kinan.example/seller#/orders']);
  }
});

test('the welcome code: beside the subject in the inbox list and as a deal, in the language of the email; no code, nothing added', async () => {
  for (const [email, lang, text, deal] of [['ar@x.com', 'ar', 'كود خصم 50% الخاص بك', 'خصم 50%'], ['en@x.com', 'en', 'Your 50% code', '50% off']]) {
    await notify.customerWelcome(user(email, 'buyer', lang), { code: 'KINAN50ABCDEF', value: 50 });
    const m = to(email);
    assert.deepStrictEqual(data(m), { '@context': 'http://schema.org', '@type': 'DiscountOffer', description: deal, discountCode: 'KINAN50ABCDEF' });
    assert.match(m.htmlContent, new RegExp(`<body[^>]*><div style="display:none[^>]*>${text}: KINAN50ABCDEF`));
    assert.ok(m.htmlContent.indexOf('>KINAN50ABCDEF<') < m.htmlContent.indexOf('<p '), 'the code comes before the text');
    assert.ok(!m.subject.includes('KINAN50'), 'not in the subject, which the admin mail log keeps');
  }
  await notify.customerWelcome(user('none@x.com', 'buyer', 'en'));
  assert.doesNotMatch(to('none@x.com').htmlContent, /ld\+json|display:none/);
  assert.doesNotMatch(mailer.layout({ title: 'Hi' }), /ld\+json|display:none/);
});

test('new codes are letters and digits only, as Gmail asks', () => {
  assert.match(require('../src/services/growth').welcomeCode(user('new@x.com', 'buyer', 'en')).code, /^KINAN50[A-Z2-9]{6}$/);
});
