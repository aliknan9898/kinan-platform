// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
// Sends one real message. Use a verified Brevo sender and your own inbox.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomBytes } = require('node:crypto');

const [email, lang = 'en'] = process.argv.slice(2);
if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email || '') || !['en', 'ar'].includes(lang)) {
  console.error('Usage: node scripts/test-order-email.js you@example.com [en|ar]');
  process.exit(1);
}

// Isolate the buyer and delivery log even when .env points at PostgreSQL.
Object.assign(process.env, {
  DATABASE_URL: '', DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-sample-')),
  PUBLIC_BASE_URL: 'https://kinan.shop', MAIL_FROM: 'hello@kinan.shop', MAIL_REPLY_TO: 'hello@kinan.shop'
});
const { config } = require('../src/config');
if (!config.mail.brevoKey) {
  console.error('Set BREVO_API_KEY in the environment or .env first.');
  process.exit(1);
}
const db = require('../src/db');
const { sendOrderConfirmationEmail } = require('../src/notify');
const buyer = db.users.insert({ email: email.toLowerCase(), lang, role: 'buyer', name: 'Example' });
const now = Date.now();
const order = {
  id: 'ord_' + randomBytes(4).toString('hex'), buyer_id: buyer.id, status: 'paid',
  created_at: now, paid_at: now, currency: 'eur', subtotal: 45, shipping_fee: 0, total: 45,
  payment: { provider: 'demo' }, shipping_address: { name: 'Example', country: 'Malta' },
  lines: [{ title: lang === 'ar' ? 'منتج تجريبي' : 'Sample product', qty: 1, price: 45 }]
};
sendOrderConfirmationEmail(order, { lang }).then((record) => {
  if (record?.status !== 'sent') throw new Error();
  console.log('Brevo accepted the sample. The order link is fictional.');
}).catch(() => {
  console.error('Sample failed. Check the Brevo key and verified sender.');
  process.exitCode = 1;
});
