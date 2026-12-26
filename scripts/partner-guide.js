// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Builds the illustrated partner guide (Arabic and English PDF) from real screens of the partner portal.
// It starts an isolated local copy (temporary data, no production keys, jobs off), walks through the whole journey with
// made-up data (apply → approve → one-time keys → add a product → export) and prints the screens with numbered marks.
// Usage: node scripts/partner-guide.js [output dir, default public/assets]. Needs Playwright with Chromium.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const ASSETS = path.join(ROOT, 'public', 'assets');
const OUT = path.resolve(process.argv[2] || ASSETS);
const PORT = Number(process.env.PORT || 3987);
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN = { email: 'guide@kinan.test', password: 'guide-only-local-1' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ltr = (s) => `<bdi class="ltr">${esc(s)}</bdi>`;

const DEMO = {
  ar: { business: 'متجر النخبة', site: 'https://elite-store.example', platform: 'shopify', country: 'DE', name: 'سارة أحمد', email: 'sara@elite-store.example' },
  en: { business: 'Elite Store', site: 'https://elite-shop.example', platform: 'shopify', country: 'DE', name: 'Sara Ahmed', email: 'sara@elite-shop.example' }
};

/** Texts. `x` holds figures read from the local run, so the worked example always matches what the app exports. */
const T = {
  ar: (x) => ({
    title: 'دليل شركاء KINAN', sub: 'من تقديم الطلب إلى عرض المنتجات في متجرك، خطوة بخطوة وبالصور.',
    steps: ['قدّم طلبًا', 'استلم مفتاحك', 'اختر المنتجات', 'استورد وبِع'], date: 'ديسمبر 2026', note: 'الصور من بوابة الشركاء ببيانات تجريبية.',
    before: 'قبل أن تبدأ', need: ['متجر إلكتروني أو موقع أو تطبيق له رابط.', 'بريد إلكتروني تستطيع فتحه، لأن مفتاحك يصل إليه.', 'مكان آمن لحفظ المفتاح، مثل برنامج كلمات المرور.'],
    s: {
      home: ['افتح بوابة الشركاء', `ادخل إلى ${ltr('kinan.shop/partners')} من الهاتف أو الكمبيوتر.`, ['اضغط <b>قدّم طلب شراكة</b> إن كنت جديدًا.', 'اضغط <b>لدي مفتاح</b> إن تمت الموافقة عليك من قبل.']],
      apply: ['املأ طلب الشراكة', 'التقديم مجاني. يراجع فريق KINAN الطلبات خلال يومي عمل ويرد بالبريد.', ['اسم متجرك أو نشاطك.', 'المنصة التي تبيع عليها.', 'بريدك. تأكد من كتابته صحيحًا، فالمفتاح يصل إليه.', 'الدول التي تبيع فيها.', 'وافق على الشروط ثم أرسل الطلب.']],
      sent: 'تظهر هذه الرسالة عندما يصل طلبك:',
      keys: ['استلم مفتاحك', 'بعد الموافقة يصلك بريد فيه زر لعرض المفتاح. الرابط صالح 7 أيام ويعمل <b>مرة واحدة فقط</b>.', ['افتح الرابط واضغط <b>اعرض مفاتيحي</b>.', 'انسخ المفتاح واحفظه قبل إغلاق الصفحة.', 'انتقل إلى <b>منتجاتي</b>.']],
      keysTip: 'أغلقت الصفحة قبل النسخ؟ لا يمكن عرض المفتاح مرة أخرى. اطلب من KINAN مفتاحًا جديدًا.',
      signin: ['ادخل إلى «منتجاتي»', '', ['الصق مفتاحك هنا.', 'اضغط <b>افتح</b>.']],
      kinds: ['نوعا المفاتيح', [[ltr('knp_test_…'), 'مفتاح اختبار: منتجات تجريبية للتعلّم. هكذا يبدأ الجميع.'], [ltr('knp_live_…'), 'مفتاح حي: منتجات KINAN الحقيقية. تصدره KINAN بعد تفعيل الوصول الحي.']]],
      add: ['أضف المنتجات', `للتجربة الآن استخدم الرقم ${ltr('kp_sbx_lamp')}. مع المفتاح الحي، الصق رابط المنتج من ${ltr('kinan.shop')}.`, ['الصق رابط المنتج أو رقمه.', 'اضغط <b>أضف</b>.', 'يظهر المنتج في قائمتك مع سعر الجملة.', 'اضغط <b>إزالة</b> لحذفه من قائمتك.']],
      addTip: 'سعر الجملة للقطعة باليورو، قبل الضريبة والتوصيل.',
      exp: ['حدّد ربحك ونزّل الملف', '', ['اختر السوق الذي تبيع فيه.', 'اكتب نسبة ربحك فوق سعر الجملة.', 'نزّل الملف المناسب لمنصتك.']],
      calc: ['مثال على السعر', ['سعر الجملة', 'نسبة الربح', 'السعر المقترح في الملف'], `يُقرَّب السعر إلى سعر ينتهي بـ ${ltr('0.99')}. هو اقتراح فقط ويمكنك تغييره في متجرك. احسب الضريبة والتوصيل ورسوم الدفع قبل اعتماد السعر.`],
      imp: ['استورد الملف في متجرك', 'في Shopify وWooCommerce تصل المنتجات غير منشورة، فتراجعها قبل أن يراها عملاؤك.', [
        ['Shopify', ['افتح <b>المنتجات</b> ثم <b>استيراد</b>.', 'ارفع <b>ملف Shopify</b>.', 'راجع المنتجات ثم فعّلها.']],
        ['WooCommerce', ['افتح <b>المنتجات</b> ثم <b>استيراد</b>.', 'ارفع <b>ملف WooCommerce</b> وأكمل الخطوات.', 'راجع المنتجات ثم انشرها.']],
        ['منصة أخرى', ['نزّل ملف <b>أي منصة (CSV)</b>.', 'افتح استيراد المنتجات في منصتك.', 'اربط أعمدة العنوان والسعر والصورة.']]]],
      check: ['راجع قبل النشر', ['العنوان والوصف واللغة', 'سعر البيع', 'الصور', 'الألوان والمقاسات', 'الكمية المتوفرة']],
      impTip: 'الملف لقطة من وقت تنزيله ولا يتحدّث وحده. نزّل ملفًا جديدًا بانتظام، أو اربط متجرك عبر الـ API.',
      dev: ['للمطوّرين: الربط عبر API', `الدليل الكامل والأمثلة على ${ltr('kinan.shop/docs/partner-api')}. جرّب الاتصال أولًا:`, 'مثال على الرد:'],
      devTip: 'ضع المفتاح على الخادم فقط، ولا تضعه أبدًا في كود الموقع أو التطبيق.',
      help: ['حل المشكلات', [
        ['لم يصل البريد', 'انظر في الرسائل غير المرغوبة، وانتظر يومي عمل، ثم راسل KINAN.'],
        ['الرابط لا يعمل', 'فُتح من قبل أو مرّت 7 أيام. اطلب مفتاحًا جديدًا.'],
        ['المفتاح غير مقبول (401)', 'انسخه كاملًا دون مسافات. إن استمر الخطأ فقد يكون ملغى.'],
        ['المنتج غير متاح (404)', 'لم يُعرض هذا المنتج للشركاء بعد. اختر غيره أو اسأل KINAN.'],
        ['السوق غير مفعّل (422)', 'اختر سوقًا ظاهرًا في صفحتك، أو اطلب إضافة السوق.'],
        ['طلبات كثيرة (429)', 'انتظر قليلًا ثم أعد المحاولة.'],
        ['تسرّب المفتاح', 'اطلب من KINAN إلغاءه فورًا وإصدار بديل.']], `للتواصل: ${ltr('kinan.shop/contact')}. اذكر اسم متجرك، ولا ترسل مفتاحك في أي رسالة.`]
    }, tip: 'مهم', x
  }),
  en: (x) => ({
    title: 'KINAN partner guide', sub: 'From your application to products in your shop, step by step with pictures.',
    steps: ['Apply', 'Get your key', 'Pick products', 'Import and sell'], date: 'December 2026', note: 'Screens show the partner portal with sample data.',
    before: 'Before you start', need: ['An online shop, website or app with a link.', 'An email address you can open: your key arrives there.', 'A safe place for the key, such as a password manager.'],
    s: {
      home: ['Open the partner portal', `Go to ${ltr('kinan.shop/partners')} on your phone or computer.`, ['Press <b>Apply for access</b> if you are new.', 'Press <b>I have a key</b> if you are already approved.']],
      apply: ['Fill in the application', 'Applying is free. KINAN reviews applications within 2 working days and replies by email.', ['Your shop or business name.', 'The platform you sell on.', 'Your email. Check the spelling: the key goes there.', 'The countries you sell to.', 'Accept the terms, then send.']],
      sent: 'You see this message once your application has arrived:',
      keys: ['Get your key', 'After approval you get an email with a button that shows your key. The link lasts 7 days and works <b>only once</b>.', ['Open the link and press <b>Show my keys</b>.', 'Copy the key and save it before you close the page.', 'Go to <b>My products</b>.']],
      keysTip: 'Closed the page before copying? The key cannot be shown again. Ask KINAN for a new one.',
      signin: ['Open “My products”', '', ['Paste your key here.', 'Press <b>Open</b>.']],
      kinds: ['The two kinds of key', [[ltr('knp_test_…'), 'Test key: sample products to learn with. Everyone starts here.'], [ltr('knp_live_…'), 'Live key: real KINAN products. KINAN issues it once live access is switched on.']]],
      add: ['Add products', `To try it now, use ${ltr('kp_sbx_lamp')}. With a live key, paste the product link from ${ltr('kinan.shop')}.`, ['Paste the product link or id.', 'Press <b>Add</b>.', 'The product appears in your list with its wholesale price.', 'Press <b>Remove</b> to take it off your list.']],
      addTip: 'The wholesale price is per unit in euros, before tax and delivery.',
      exp: ['Set your markup and download', '', ['Choose the market you sell in.', 'Enter your markup on the wholesale price.', 'Download the file for your platform.']],
      calc: ['Price example', ['Wholesale price', 'Markup', 'Suggested price in the file'], 'The price is rounded to end in .99. It is only a suggestion and you can change it in your shop. Allow for tax, delivery and payment fees before you settle on a price.'],
      imp: ['Import the file into your shop', 'In Shopify and WooCommerce, products arrive unpublished, so you can check them before customers see them.', [
        ['Shopify', ['Open <b>Products</b>, then <b>Import</b>.', 'Upload the <b>Shopify file</b>.', 'Check the products, then activate them.']],
        ['WooCommerce', ['Open <b>Products</b>, then <b>Import</b>.', 'Upload the <b>WooCommerce file</b> and follow the steps.', 'Check the products, then publish them.']],
        ['Another platform', ['Download <b>Any platform (CSV)</b>.', 'Open the product import in your platform.', 'Match the title, price and image columns.']]]],
      check: ['Check before you publish', ['Title, description and language', 'Selling price', 'Photos', 'Colours and sizes', 'Stock quantity']],
      impTip: 'The file is a snapshot and does not update itself. Download a new one regularly, or connect your shop through the API.',
      dev: ['For developers: connect through the API', `The full guide and examples are at ${ltr('kinan.shop/docs/partner-api')}. Test the connection first:`, 'Example answer:'],
      devTip: 'Keep the key on your server only. Never put it in website or app code.',
      help: ['Solve problems', [
        ['No email arrived', 'Check your spam folder, allow 2 working days, then contact KINAN.'],
        ['The link does not work', 'It was opened before, or 7 days have passed. Ask for a new key.'],
        ['Key not accepted (401)', 'Copy all of it without spaces. If it still fails, it may be revoked.'],
        ['Product not available (404)', 'It is not offered to partners yet. Pick another or ask KINAN.'],
        ['Market not enabled (422)', 'Choose a market shown on your page, or ask for it to be added.'],
        ['Too many requests (429)', 'Wait a moment, then try again.'],
        ['Your key leaked', 'Ask KINAN to revoke it at once and issue a new one.']], `Contact: ${ltr('kinan.shop/contact')}. Give your shop name, and never send your key in a message.`]
    }, tip: 'Important', x
  })
};

async function json(url, { method = 'GET', body, headers = {} } = {}) {
  const r = await fetch(BASE + url, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${url}: ${r.status} ${JSON.stringify(j).slice(0, 200)}`);
  return { j, r };
}

async function startServer() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-guide-'));
  const child = spawn(process.execPath, ['src/server.js'], { cwd: ROOT, stdio: 'ignore', env: { PATH: process.env.PATH, HOME: data, NODE_ENV: 'staging', PORT: String(PORT), DATA_DIR: data, RUN_JOBS: '0', PUBLIC_BASE_URL: BASE, ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD: ADMIN.password } });
  const stop = async () => { if (child.exitCode === null) { const gone = new Promise((r) => child.once('exit', r)); child.kill(); await gone; } fs.rmSync(data, { recursive: true, force: true }); };
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) break;
    if (await fetch(`${BASE}/healthz`).then((r) => r.ok, () => false)) return stop;
    await new Promise((r) => setTimeout(r, 150));
  }
  await stop(); throw new Error('The local server did not start');
}

/** Screenshot of one element with numbered marks on the controls the text talks about. */
async function shot(page, selector, marks = [], pad = 6) {
  await page.evaluate((list) => {
    document.querySelectorAll('.gmark').forEach((e) => e.remove());
    const rtl = document.documentElement.dir === 'rtl';
    list.forEach((sel, i) => {
      const el = document.querySelector(sel); if (!el) throw new Error(`guide: ${sel} not found`);
      // on a label: right after its text, so no letter is covered; on a control: over its outer corner
      const text = ['LABEL', 'B', 'SPAN'].includes(el.tagName); const range = document.createRange(); range.selectNodeContents(el);
      const r = text ? range.getBoundingClientRect() : el.getBoundingClientRect(); const m = document.createElement('div'); m.className = 'gmark'; m.textContent = i + 1;
      const x = window.scrollX + (text ? (rtl ? r.left - 34 : r.right + 8) : (rtl ? r.right : r.left) - (rtl ? 8 : 20)); const y = window.scrollY + (text ? (r.top + r.bottom) / 2 - 12 : r.top - 16);
      m.style.cssText = `position:absolute;left:${Math.min(document.documentElement.clientWidth - 27, Math.max(3, x))}px;top:${y}px;width:24px;height:24px;border-radius:50%;background:#d9480f;color:#fff;font:700 14px/24px sans-serif;text-align:center;box-shadow:0 0 0 3px #fff;z-index:9999`;
      document.body.append(m);
    });
  }, marks);
  const box = await page.locator(selector).boundingBox();
  const s = await page.evaluate(() => [window.scrollX, window.scrollY]);
  const buf = await page.screenshot({ fullPage: true, type: 'jpeg', quality: 86, clip: { x: Math.max(0, box.x + s[0] - pad), y: Math.max(0, box.y + s[1] - pad), width: box.width + pad * 2, height: box.height + pad * 2 } });
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}

async function capture(browser, L, adminHeaders) {
  const d = DEMO[L]; const img = {};
  const ctx = await browser.newContext({ viewport: { width: 860, height: 900 }, deviceScaleFactor: 2, locale: L === 'ar' ? 'ar' : 'en-GB' });
  // Sandbox photos are placeholders on a domain that does not exist; show a plain picture instead of a broken one.
  await ctx.route('https://assets.example.com/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52"><rect width="52" height="52" fill="#eee9fb"/><path d="M18 24l3-10h10l3 10zM25 24h2v13h-2zM19 37h14v2H19z" fill="#48278c"/></svg>' }));
  const page = await ctx.newPage(); page.on('dialog', (x) => x.dismiss());
  await page.goto(`${BASE}/partners?lang=${L}`); await page.waitForFunction(() => document.querySelectorAll('#platform option').length > 1);
  if (await page.evaluate(() => document.documentElement.lang) !== L) throw new Error(`guide: the page did not open in ${L}`);
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: 'body{-webkit-font-smoothing:antialiased}' });

  // home: header to the "how it works" cards
  await page.evaluate(() => { const w = document.createElement('div'); w.id = 'gwrap'; const s = document.querySelector('#v-home'); const kids = [...s.children].slice(0, 3); s.prepend(w); w.append(...kids); });
  img.home = await shot(page, '#gwrap', ['#gwrap .site-acts a:nth-child(1)', '#gwrap .site-acts a:nth-child(2)'], 24);

  // apply
  await page.goto(`${BASE}/partners?lang=${L}#/apply`); await page.waitForFunction(() => document.querySelectorAll('#platform option').length > 1);
  await page.fill('#business_name', d.business); await page.fill('#website', d.site); await page.selectOption('#platform', d.platform); await page.selectOption('#country', d.country);
  await page.fill('#contact_name', d.name); await page.fill('#email', d.email); await page.check('#markets input[value=DE]'); await page.check('#markets input[value=GB]'); await page.check('#accept');
  await page.evaluate(() => document.activeElement?.blur());
  img.apply = await shot(page, '#apply', ['label[for=business_name]', 'label[for=platform]', 'label[for=email]', '#markets-h', '#apply button']);
  await page.click('#apply button'); await page.waitForSelector('#apply-msg .ok');
  img.sent = await shot(page, '#apply-msg .ok');

  // approval by an admin (local), then the one-time link
  const { j: list } = await json('/api/admin/partners/applications', { headers: adminHeaders });
  const { j: ok } = await json(`/api/admin/partners/applications/${list.applications.find((a) => a.email === d.email).id}/approve`, { method: 'POST', body: {}, headers: adminHeaders });
  await page.goto('about:blank'); await page.goto(`${BASE}/partners?lang=${L}${new URL(ok.reveal_url).hash}`);
  const before = await page.locator('#reveal').boundingBox(); if (!before) throw new Error('guide: no reveal button');
  await page.click('#reveal'); await page.waitForSelector('#keys-out .site-key');
  const key = (await page.textContent('#keys-out .site-key')).trim();
  await page.evaluate(() => { document.querySelector('#keys-out .site-key').textContent = 'knp_test_••••••••••••••••••••••••••••••••'; }); // never print a whole key
  img.keys = await shot(page, '#v-keys', ['#reveal', '#keys-out [data-copy]', '#keys-out a[href="#/portal"]'], 24);

  // portal
  await page.goto('about:blank'); await page.goto(`${BASE}/partners?lang=${L}#/portal`); await page.fill('#pkey', key); await page.evaluate(() => document.activeElement?.blur());
  img.signin = await shot(page, '#signin', ['label[for=pkey]', '#signin button']);
  await page.click('#signin button'); await page.waitForSelector('#portal:not(.hide)');
  for (const p of ['kp_sbx_basket', 'kp_sbx_lamp']) { await page.fill('#plink', p); await page.click('#add button'); await page.waitForFunction((id) => document.querySelector(`[data-rm="${id}"]`), p); }
  await page.fill('#plink', 'kp_sbx_lamp'); await page.evaluate(() => { document.activeElement?.blur(); document.querySelector('#add-msg').textContent = ''; });
  await page.waitForLoadState('networkidle');
  // picture of the "add" form with the list right under it, without the export card between them
  await page.evaluate(() => { const w = document.createElement('div'); w.id = 'gadd'; const p = document.querySelector('#portal'); const ex = document.querySelector('[data-export]').closest('.site-card'); ex.id = 'gexp'; p.prepend(w); w.append(document.querySelector('#add'), document.querySelector('#list')); });
  img.add = await shot(page, '#gadd', ['label[for=plink]', '#add button', '#list li:first-child b', '#list li:first-child [data-rm]']);
  img.exp = await shot(page, '#gexp', ['label[for=market]', 'label[for=markup]', '[data-export=shopify]']);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-export=generic]')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8').replace(/^\ufeff/, '').trim().split('\r\n').map((l) => [...l.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1]));
  const row = Object.fromEntries(csv[0].map((h, i) => [h, csv.find((r) => r[0] === 'kp_sbx_lamp')[i]]));
  const { j: me } = await json('/api/partner/v1/me', { headers: { Authorization: `Bearer ${key}` } });
  await ctx.close();
  return { img, x: { wholesale: row.wholesale_price_ex_tax, retail: row.suggested_retail_price, me: { environment: me.environment, store: { name: d.business, platform: me.store.platform }, markets: me.markets, currencies: me.currencies } } };
}

function html(L, { img, x }) {
  const t = T[L](x); const s = t.s; let n = 0;
  const h = ([title, lead]) => `<h2><span class="n">${++n}</span>${title}</h2>${lead ? `<p>${lead}</p>` : ''}`;
  const pic = (k, cls = '') => `<img class="shot ${cls}" src="${img[k]}" alt="">`;
  const legend = (l) => `<ol>${l.map((i) => `<li>${i}</li>`).join('')}</ol>`;
  const tip = (m) => `<div class="tip"><b>${t.tip}:</b> ${m}</div>`;
  const page = (b) => `<section>${b}</section>`;
  const curl = 'curl -H "Authorization: Bearer $KINAN_PARTNER_KEY" \\\n  https://kinan.shop/api/partner/v1/me';
  return `<!doctype html><html lang="${L}" dir="${L === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(t.title)}</title><style>
@font-face{font-family:Plex;font-weight:400;src:url(plexar-regular.woff)}@font-face{font-family:Plex;font-weight:600;src:url(plexar-semibold.woff)}@font-face{font-family:Plex;font-weight:700;src:url(plexar-bold.woff)}
*{box-sizing:border-box}body{margin:0;font:400 11.5pt/1.7 Plex,sans-serif;color:#2b2050}b{font-weight:600}
section{break-before:page}section:first-child{break-before:auto}h1{font-size:36pt;line-height:1.3;margin:0;color:#48278c}
h2{font-size:19pt;line-height:1.4;margin:0 0 6px;display:flex;gap:10px;align-items:center;color:#48278c}h2:not(:first-child){margin-top:26px}h3{font-size:13pt;margin:18px 0 6px}
h2 .n{flex:none;width:34px;height:34px;border-radius:50%;background:#48278c;color:#fff;font-size:14pt;display:grid;place-items:center}p{margin:0 0 10px}
.shot{display:block;max-width:100%;max-height:150mm;margin:10px auto 12px;border:1px solid #dcd3ee;border-radius:10px}.shot.s{max-width:78%}
ol{list-style:none;counter-reset:s;margin:0;padding:0}ol li{counter-increment:s;position:relative;padding-inline-start:34px;margin-bottom:6px}
ol li::before{content:counter(s);position:absolute;inset-inline-start:0;top:3px;width:22px;height:22px;border-radius:50%;background:#d9480f;color:#fff;font:700 9.5pt/22px Plex;text-align:center}
ul{margin:0;padding-inline-start:20px}.tip{margin:14px 0 0;background:#fff6e5;border:1px solid #f1d9a8;border-radius:10px;padding:9px 13px;break-inside:avoid}
table{width:100%;border-collapse:collapse;margin:8px 0;break-inside:avoid}td,th{border-bottom:1px solid #dcd3ee;padding:9px 8px;text-align:start;vertical-align:top}th{background:#f1ecfa;font-weight:600}td:first-child{font-weight:600;width:34%}.calc td{font-size:15pt;font-weight:600;width:auto}
pre{direction:ltr;text-align:left;background:#2b2050;color:#f1ecfa;border-radius:10px;padding:12px 14px;font:9.5pt/1.6 'DejaVu Sans Mono',monospace;white-space:pre-wrap;margin:8px 0 12px}.ltr{direction:ltr;unicode-bidi:isolate}
.cover{height:262mm;display:flex;flex-direction:column;justify-content:space-between}.brand{display:flex;gap:12px;align-items:center;font-size:18pt;font-weight:700}.brand img{width:54px}.lead{font-size:15pt;margin-top:10px;color:#564b6d}
.flow{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.flow div{background:#f1ecfa;border-radius:12px;padding:14px;font-weight:600}.flow i{display:block;font-style:normal;font-size:22pt;font-weight:700;color:#48278c;line-height:1.3}
.cols{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:12px 0}.cols>div{border:1px solid #dcd3ee;border-radius:12px;padding:12px 14px}.cols h3{margin:0 0 8px}.muted{color:#564b6d;font-size:10pt}
.check{list-style:none;padding:0}.check li{padding:5px 0}.check li::before{content:"";display:inline-block;width:13px;height:13px;border:1.6px solid #48278c;border-radius:3px;margin-inline-end:10px;vertical-align:-1px}
</style></head><body>
<section class="cover"><div class="brand"><img src="logo-seller.png" alt=""><span>KINAN</span></div><div><h1>${t.title}</h1><p class="lead">${t.sub}</p></div>
<div class="flow">${t.steps.map((v, i) => `<div><i>${i + 1}</i>${v}</div>`).join('')}</div><div><h3>${t.before}</h3><ul>${t.need.map((v) => `<li>${v}</li>`).join('')}</ul></div><div class="muted">KINAN COMMERCE LTD · ${t.date}<br>${t.note}</div></section>
${page(h(s.home) + pic('home') + legend(s.home[2]))}
${page(h(s.apply) + pic('apply') + legend(s.apply[2]) + `<p style="margin-top:12px">${s.sent}</p>` + pic('sent', 's'))}
${page(h(s.keys) + pic('keys') + legend(s.keys[2]) + tip(s.keysTip))}
${page(h(s.signin) + pic('signin') + legend(s.signin[2]) + `<h3>${s.kinds[0]}</h3><table>${s.kinds[1].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`)}
${page(h(s.add) + pic('add') + legend(s.add[2]) + tip(s.addTip))}
${page(h(s.exp) + pic('exp') + legend(s.exp[2]) + `<h3>${s.calc[0]}</h3><table class="calc"><tr>${s.calc[1].map((v) => `<th>${v}</th>`).join('')}</tr><tr><td>${ltr('€' + x.wholesale)}</td><td>${ltr('40%')}</td><td>${ltr('€' + x.retail)}</td></tr></table><p>${s.calc[2]}</p>`)}
${page(h(s.imp) + `<div class="cols">${s.imp[2].map(([a, l]) => `<div><h3>${a}</h3>${legend(l)}</div>`).join('')}</div><h3>${s.check[0]}</h3><ul class="check">${s.check[1].map((v) => `<li>${v}</li>`).join('')}</ul>` + tip(s.impTip))}
${page(h(s.dev) + `<pre>${esc(curl)}</pre><p>${s.dev[2]}</p><pre>${esc(JSON.stringify(x.me, null, 2))}</pre>` + tip(s.devTip))}
${page(h([s.help[0]]) + `<table>${s.help[1].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>` + tip(s.help[2]))}
</body></html>`;
}

(async () => {
  const stop = await startServer(); let browser;
  try {
    const { j } = await json('/api/auth/login', { method: 'POST', body: ADMIN });
    if (!j.token) throw new Error('guide: local admin sign-in gave no token');
    browser = await chromium.launch();
    for (const L of ['ar', 'en']) {
      const data = await capture(browser, L, { Authorization: `Bearer ${j.token}` });
      const f = path.join(ASSETS, `.partner-guide-${L}.html`); // next to the fonts and logo, so relative URLs resolve
      try {
        fs.writeFileSync(f, html(L, data));
        const p = await browser.newPage(); await p.goto(`file://${f}`); await p.evaluate(() => document.fonts.ready);
        await p.pdf({ path: path.join(OUT, `kinan-partner-guide-${L}.pdf`), format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
          footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#564b6d;font-family:sans-serif">kinan.shop/partners · <span class="pageNumber"></span> / <span class="totalPages"></span></div>', margin: { top: '14mm', bottom: '16mm', left: '15mm', right: '15mm' } });
        await p.close();
      } finally { fs.rmSync(f, { force: true }); }
      console.log(`kinan-partner-guide-${L}.pdf written`);
    }
  } finally { if (browser) await browser.close(); await stop(); }
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
