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
    lines: [{ seller_id: shop(s1), title: evil, qty: 2, price: 10, listing_id: 'lst_1', mp_sku_id: 'SUPPLIER-9', image: 'https://img.example/a.jpg' }, { seller_id: shop(s2), title: 'Cup', qty: 1, price: 10 }] });
  notify.orderPaid(o);
  for (let i = 0; i < 100 && !(to('b@x.com') && to('s1@x.com') && to('s2@x.com')); i++) await new Promise((r) => setTimeout(r, 20));
  const ref = o.id.slice(-8).toUpperCase(); const url = `https://kinan.example/orders/${ref}`;
  const d = data(to('b@x.com'));
  assert.deepStrictEqual([d['@type'], d.orderNumber, d.orderStatus, d.orderDate, d.merchant.name, d.price, d.priceCurrency], ['Order', ref, 'http://schema.org/OrderProcessing', '2026-12-23T00:00:00.000Z', 'KINAN', '15.00', 'EUR']);
  assert.deepStrictEqual(d.acceptedOffer.map((x) => [x.itemOffered.name, x.price, x.priceCurrency, x.eligibleQuantity.value, x.seller.name]), [[evil, '5.00', 'EUR', '2', 'KINAN'], ['Cup', '5.00', 'EUR', '1', 'KINAN']]);
  assert.strictEqual(d.url, url);
  assert.deepStrictEqual([d.acceptedOffer[0].itemOffered.url, d.acceptedOffer[0].itemOffered.image, d.acceptedOffer[0].itemOffered.sku], ['https://kinan.example/p/lst_1', 'https://img.example/a.jpg', 'lst_1']);
  // An item without a product page or photo still has every field, and the supplier's number is never in it
  assert.deepStrictEqual(d.acceptedOffer[1].itemOffered, { '@type': 'Product', name: 'Cup', sku: `${ref}-2`, url: 'https://kinan.example/shop', image: 'https://kinan.example/assets/icon-512.png' });
  assert.ok(!to('b@x.com').htmlContent.includes('SUPPLIER-9')); assert.deepStrictEqual(d.priceSpecification, { '@type': 'PriceSpecification', validFrom: d.orderDate, price: '15.00', priceCurrency: 'EUR' });
  // Compact receipt with line totals and one action. Product links remain in JSON-LD.
  const html = to('b@x.com').htmlContent; const s2html = to('s2@x.com').htmlContent;
  assert.match(html, /dir="rtl"/);
  for (const part of ['max-width:520px', '>تم الطلب<', 'رقم الطلب', `#${ref}</strong>`, '€10.00', '€5.00', `href="${url}"`, '>عرض الطلب<']) assert.ok(html.includes(part), part);
  assert.deepStrictEqual([...html.matchAll(/<a href="([^"]*)"/g)].map((x) => x[1]), [url, 'https://kinan.example'], 'one action, and the site in the footer');
  assert.doesNotMatch(html, /<img |<script>alert/);
  for (const part of ['1 item from Kinan', '>New order<', '23 December 2026', '<bdi>$10.00</bdi>', '>View order<', 'icon-seller-192.png']) assert.ok(s2html.includes(part), part);
  assert.ok(to('s1@x.com').htmlContent.includes('>مركز البائعين<') && !/Seller Center/.test(to('s1@x.com').htmlContent), 'Arabic only');
  // The plain-text version: one fact per line
  const plain = to('b@x.com').textContent; assert.ok(!/Secret|<bdi|&nbsp;/.test(plain));
  for (const part of [`رقم الطلب: ${ref}\n`, 'المبلغ المدفوع: €15.00 EUR\n', 'المنتج: Cup\nالكمية: 1\nسعر القطعة: €5.00', `عرض الطلب: ${url}`]) assert.ok(plain.includes(part), part);
  assert.match(to('s2@x.com').textContent, new RegExp(`New order\nPlaced on: .*2026\nOrder number: ${ref}\nSale value: \\$10\\.00\n\nItem: Cup\nQuantity: 1\nItem price: \\$10\\.00`));
  assert.ok(to('b@x.com').subject.includes(`€15.00 (${ref})`), to('b@x.com').subject);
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
    assert.ok(m.htmlContent.indexOf('user-select:all') < m.htmlContent.indexOf('<p '), 'the code comes before the text');
    assert.ok(m.htmlContent.indexOf('user-select:all') < m.htmlContent.indexOf('>KINAN<'), 'in its own card, above the message');
    const tiles = m.htmlContent.match(/user-select:all">(.*?)<\/div>/)[1];
    assert.strictEqual(tiles, 'KINAN50ABCDEF', 'one piece of text: a long press selects all of it');
    assert.doesNotMatch(m.htmlContent + m.textContent + m.subject, /verification code|confirmation code|رمز التحقق|رمز التأكيد/i);
    assert.ok(m.textContent.includes(`${text}: KINAN50ABCDEF`)); assert.ok(m.htmlContent.includes('href="https://kinan.example/code/KINAN50ABCDEF"'));
    assert.ok(!m.subject.includes('KINAN50'), 'not in the subject, which the admin mail log keeps');
  }
  await notify.customerWelcome(user('none@x.com', 'buyer', 'en'));
  assert.doesNotMatch(to('none@x.com').htmlContent, /ld\+json|display:none/);
  assert.doesNotMatch(mailer.layout({ title: 'Hi' }), /ld\+json|display:none/);
});

test('new codes are letters and digits only, as Gmail asks', () => {
  assert.match(require('../src/services/storefront/growth').welcomeCode(user('new@x.com', 'buyer', 'en')).code, /^KINAN50[A-Z2-9]{6}$/);
});

test('the example emails: to the person asking only, marked as a test, and nothing is created', async () => {
  const boss = user('boss@x.com', 'admin', 'ar'); const count = () => [db.orders.all().length, db.coupons.all().length]; const before = count(); mails.length = 0;
  for (let i = 0; i < 2; i++) assert.deepStrictEqual(await notify.samples(boss, 'ar'), { to: 'boss@x.com', sent: 5, total: 5, error: null });
  assert.strictEqual(mails.length, 10, 'can be sent again'); assert.deepStrictEqual(count(), before);
  assert.ok(mails.every((m) => m.to[0].email === 'boss@x.com' && (m.subject.startsWith('[اختبار]') || (['Your KINAN verification code', 'رمز التحقق الخاص بك من KINAN'].includes(m.subject) && /test email|رسالة اختبار/.test(m.textContent)))));
  assert.deepStrictEqual(mails.slice(0, 5).filter((m) => m.htmlContent.includes('ld+json')).map((m) => data(m)['@type']).sort(), ['DiscountOffer', 'EmailMessage', 'Order']);
});

test('a verification code: whole in one element, left to right, the same in the plain text and preview, never in the subject or log', async () => {
  const T = { en: ['Your KINAN verification code', 'Your verification code is:', 'Your KINAN verification code is 048213.', 'This code expires in 10 minutes.'], ar: ['رمز التحقق الخاص بك من KINAN', 'رمز التحقق الخاص بك هو:', 'رمز التحقق الخاص بك من KINAN هو 048213.', 'تنتهي صلاحية هذا الرمز خلال 10 دقائق.'] };
  const seen = []; const keep = [console.log, console.error]; console.log = console.error = (...a) => seen.push(a.join(' '));
  try {
    for (const lang of ['en', 'ar']) {
      const [subject, label, sentence, expiry] = T[lang]; mails.length = 0; const rec = await notify.sendVerificationCodeEmail({ to: 'v@x.com', code: '048213', lang }); const { htmlContent: html, textContent: text, ...m } = mails[0];
      assert.deepStrictEqual([rec.status, m.subject], ['sent', subject]);
      assert.match(html, new RegExp(`<p [^>]*>${label}</p>\\s*<div dir="ltr" style="font-size:32px;font-weight:700;letter-spacing:6px;user-select:all;-webkit-user-select:all;text-align:center;[^"]*">\\s*048213\\s*</div>`));
      assert.match(html, new RegExp(`<body[^>]*><div style="display:none[^>]*>${sentence} ${expiry}`)); assert.strictEqual(html.split('048213').length, 3, 'the preview and the code');
      assert.ok(text.startsWith(`${sentence}\n${expiry}\n`), text); assert.strictEqual(text.split(expiry).length, 2, 'the expiry once'); assert.ok(html.includes(`>${expiry}<`));
      assert.strictEqual(html.includes('dir="rtl"'), lang === 'ar'); assert.ok(html.includes(`<html lang="${lang}">`));
      assert.doesNotMatch(html + text, /<script|onclick|javascript:|ld\+json|KINAN50|\/shop"|undefined/i);
      assert.ok(!JSON.stringify(db.mail.get(rec.id)).includes('048213'));
    }
    // A provider error that repeats the message does not put the code in the log
    const real = global.fetch; global.fetch = async () => ({ ok: false, status: 400, text: async () => 'bad content: code is 048213' });
    try { const rec = await notify.sendVerificationCodeEmail({ to: 'v@x.com', code: '048213', lang: 'en' }); assert.strictEqual(rec.status, 'failed'); assert.ok(!JSON.stringify(rec).includes('048213')); } finally { global.fetch = real; }
  } finally { [console.log, console.error] = keep; }
  assert.ok(seen.length && !seen.join().includes('048213'));
  for (const code of ['12345', '1234567', '12<b>45', '']) assert.throws(() => notify.sendVerificationCodeEmail({ to: 'v@x.com', code, lang: 'en' }), /6 digits/);
});

test('the order status in the data can be set', async () => {
  mails.length = 0; const o = db.orders.find((x) => x.status === 'paid'); db.mail.remove(db.mail.find((m) => m.key === `paid:${o.id}`).id);
  await notify.sendOrderConfirmationEmail(o, { orderStatus: 'http://schema.org/OrderDelivered' });
  assert.strictEqual(data(mails[0]).orderStatus, 'http://schema.org/OrderDelivered');
});

test('buyer confirmation uses the authenticated shop desk, explicit language and one send per order', async () => {
  db.settings.insert({ id: 'mail_domain', authenticated: true, domain: 'kinan.shop' });
  const buyer = user('sample@example.com', 'buyer', 'ar');
  const order = { id: 'ord_12345678', buyer_id: buyer.id, currency: 'eur', total: 45,
    lines: [{ title: 'Cup & "Saucer" #141b3a', qty: 1, price: 45 }] };
  mails.length = 0;
  await notify.sendOrderConfirmationEmail(order, { lang: 'en' });
  await notify.sendOrderConfirmationEmail(order, { lang: 'en' });
  assert.strictEqual(mails.length, 1);
  const [m] = mails;
  assert.strictEqual(m.sender.email, 'hello@kinan.shop');
  assert.match(m.htmlContent, /lang="en"/);
  assert.match(m.htmlContent, /Cup &amp; &quot;Saucer&quot; #141b3a/);
  assert.match(m.htmlContent, /Order number: <strong dir="ltr">#12345678/);
  assert.match(m.htmlContent, />View order<\/a>/);
  assert.match(m.htmlContent, /\(x1\)/);
  assert.match(m.textContent, /Order placed/);
  const d = data(m);
  assert.strictEqual(d['@context'], 'http://schema.org');
  assert.deepStrictEqual(d.potentialAction, { '@type': 'ViewAction', url: d.url });
  assert.strictEqual(d.acceptedOffer[0].itemOffered.name, order.lines[0].title);
});

test('gift card and cart reminder: the whole code in its own card above the message, with its button', async () => {
  const cards = (m) => { const at = m.htmlContent.indexOf('user-select:all'); assert.ok(at > 0 && at < m.htmlContent.indexOf('>KINAN<')); assert.doesNotMatch(m.htmlContent, /undefined|2px dashed/); assert.doesNotMatch(m.htmlContent + m.textContent + m.subject, /verification code/i); return m.htmlContent.match(/user-select:all">(.*?)<\/div>/)[1].replace(/<[^>]*>/g, ''); };
  const buyer = user('giver@x.com', 'buyer', 'en'); mails.length = 0; const giftcards = require('../src/services/money/giftcards');
  const g = await giftcards.create(buyer, { amount: 25, currency: 'USD', to_email: 'friend@x.com' }); await giftcards.confirm(buyer, g.id);
  const { code } = db.giftcards.get(g.id); for (let i = 0; i < 100 && mails.length < 2; i++) await new Promise((r) => setTimeout(r, 20));
  assert.deepStrictEqual([cards(to('friend@x.com')), cards(to('giver@x.com'))], [code, code]);
  assert.ok(to('friend@x.com').htmlContent.includes(`href="https://kinan.example/#/giftcards/${code}"`)); assert.ok(to('friend@x.com').textContent.includes(`gift card code: ${code}`));
  const now = Date.now(); const u = user('cart@x.com', 'buyer', 'en'); mails.length = 0;
  const c = db.carts.insert({ user_id: u.id, items: [{ listing_id: 'gone', title: 'Lamp', qty: 1 }], changed_at: now - 25 * 3600e3, reminded_step: 1 });
  assert.strictEqual(require('../src/services/storefront/growth').cartReminders(now), 1); for (let i = 0; i < 100 && !mails.length; i++) await new Promise((r) => setTimeout(r, 20));
  const cart = db.carts.get(c.id).reminder_code; assert.match(cart, /^CART-/); assert.strictEqual(cards(mails[0]), cart); assert.ok(mails[0].htmlContent.includes(`href="https://kinan.example/code/${cart}"`));
});

test('the order receipt shows the date, the amount paid, the attached invoice and the registered company', async () => {
  const buyers = [['en', 'Total paid', 'Placed on', 'Your invoice is attached'], ['ar', 'المبلغ المدفوع', 'تاريخ الطلب', 'فاتورتك مرفقة']];
  for (const [lang, total, placed, invoice] of buyers) {
    mails.length = 0; const u = user(`receipt-${lang}@x.com`, 'buyer', lang);
    const o = db.orders.insert({ buyer_id: u.id, status: 'paid', paid_at: Date.UTC(2026, 11, 23), currency: 'eur', subtotal: 40, shipping_fee: 5, total: 45, shipping_address: { name: 'Secret Name', country: 'MT' }, lines: [{ title: 'Cup <b>', qty: 2, price: 20 }] });
    assert.strictEqual((await notify.sendOrderConfirmationEmail(o)).status, 'sent'); const m = mails[0]; const html = m.htmlContent;
    for (const part of [`>${total}<`, '<bdi>€45.00 EUR</bdi>', `${placed}: <bdi>`, '2026</bdi>', `>${invoice}`, 'company no. 17613327', 'Cup &lt;b&gt;']) assert.ok(html.includes(part), `${lang}: ${part}`);
    assert.ok(m.textContent.includes(`${total}: €45.00 EUR`)); assert.strictEqual(m.attachment.length, 1); assert.doesNotMatch(html, /Secret|undefined/);
    assert.strictEqual(html.includes('dir="rtl"'), lang === 'ar'); assert.strictEqual(data(m).price, '45.00');
  }
});
