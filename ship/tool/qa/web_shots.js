#!/usr/bin/env node
// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Visual QA (opt-in): screenshots of the Kinan Ship website (public/ship.html) at 390 px against a LOCAL backend in
 * demo mode (KINAN_SHIP_MODE=demo, empty temporary DATA_DIR), to compare with ship/tool/qa/native_shots_test.dart.
 *   KINAN_QA_BACKEND=http://127.0.0.1:3999 KINAN_QA_OUT=/tmp/ship-shots node ship/tool/qa/web_shots.js
 * Only http://127.0.0.1 / localhost is accepted: this never talks to production. Demo carriers, test payment only.
 */
const { chromium } = require('playwright');
const fs = require('fs');

const backend = process.env.KINAN_QA_BACKEND || '';
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(backend)) { console.error('Refusing: KINAN_QA_BACKEND must be a local http://127.0.0.1:<port> backend'); process.exit(1); }
const out = process.env.KINAN_QA_OUT || '/tmp/kinan-ship-shots';
fs.mkdirSync(out, { recursive: true });

async function fillShipment(page) {
  await page.selectOption('[name="from.country"]', 'GB');
  await page.fill('[name="from.city"]', 'London');
  await page.fill('[name="from.postal_code"]', 'SW1A 1AA');
  await page.fill('[name="to.city"]', 'Valletta');
  await page.fill('[name="to.postal_code"]', 'VLT 1000');
  await page.fill('[name="parcels.0.weight_kg"]', '2');
  for (const f of ['length_cm', 'width_cm', 'height_cm']) await page.fill(`[name="parcels.0.${f}"]`, '30');
  await page.fill('[name="goods.description"]', 'Books');
  await page.fill('[name="goods.value"]', '40');
}

async function fillBooking(page) {
  const people = { sender: ['Ann Sender', '+44 20 7946 0000', 'ann@example.test', '1 Test Street'], receiver: ['Rob Receiver', '+356 2100 0000', '', '2 Republic Street'] };
  for (const [who, [name, phone, email, line1]] of Object.entries(people)) {
    await page.fill(`[name="${who}.name"]`, name);
    await page.fill(`[name="${who}.phone"]`, phone);
    await page.fill(`[name="${who}.email"]`, email);
    await page.fill(`[name="${who}.line1"]`, line1);
  }
  await page.check('[name="no_prohibited"]');
  await page.check('[name="accept_terms"]');
}

const shots = [
  ['web_form', 'en', 'form'],
  ['web_form_ar', 'ar', 'form'],
  ['web_offers', 'en', 'offers'],
  ['web_offers_ar', 'ar', 'offers'],
  ['web_booking', 'en', 'booking'],
  ['web_status', 'en', 'status'],
  ['web_status_ar', 'ar', 'status'],
];

(async () => {
  const browser = await chromium.launch();
  for (const [name, lang, step] of shots) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    await ctx.addInitScript((l) => {
      localStorage.setItem('kinan_lang', l);
      localStorage.setItem('kinan_theme', 'light');
      localStorage.setItem('kinan_consent', 'no');
    }, lang);
    const page = await ctx.newPage();
    await page.route((url) => !url.href.startsWith(backend), (route) => route.abort());
    await page.goto(`${backend}/ship`, { waitUntil: 'load' });
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    if (step !== 'form') {
      await fillShipment(page);
      await page.click('#go');
      await page.waitForSelector('[data-pick]');
    }
    let shot = page;
    if (step === 'offers') shot = page.locator('#results');
    if (step === 'booking' || step === 'status') {
      await page.locator('[data-pick]').first().click();
      await fillBooking(page);
      shot = page.locator('#booking');
    }
    if (step === 'status') {
      await page.click('#bookGo');
      await page.waitForSelector('#demoPay', { timeout: 10000 });
      await page.click('#demoPay');
      await page.waitForTimeout(1500);
      shot = page.locator('#bookingView');
    }
    await page.waitForTimeout(800);
    if (shot === page) await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    else await shot.screenshot({ path: `${out}/${name}.png` });
    console.log('saved', name);
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
