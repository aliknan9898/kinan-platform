// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Builds the illustrated guide to the Public API and the API Control Center (Arabic and English PDF) from real screens.
// Needs a LOCAL test server with demo data and a signed-in admin session, and Playwright with Chromium:
//   GUIDE_BASE=http://127.0.0.1:4100 GUIDE_SESSION=<admin session> node scripts/api-guide.js [output dir, default docs/public-api]
'use strict';
const path = require('path');
const { chromium } = require('playwright');

const { GUIDE_BASE: BASE = 'http://127.0.0.1:3000', GUIDE_SESSION: SESSION } = process.env;
if (!SESSION || !['127.0.0.1', 'localhost'].includes(new URL(BASE).hostname)) { console.error('Set GUIDE_SESSION, and GUIDE_BASE to a local test server.'); process.exit(1); }
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs', 'public-api'));
const b = (s) => `<bdi dir="ltr" class="m">${s}</bdi>`;

const T = {
  ar: {
    title: 'دليل KINAN API', sub: 'كيف تضيف شريكاً وتدير مفاتيحه وتجرّب الطلب الكامل، بالصور.', state: 'الـ API مغلق افتراضياً. الصور من خادم تجريبي ببيانات وهمية، والطلبات الحقيقية ما زالت مقفلة.', admin: 'للإدارة', dev: 'للمطوّر لدى الشريك',
    steps: [
      ['key', 'أضف شريكاً وأنشئ مفتاحه', ['افتح <b>مركز التحكم بالـ API</b> من قسم المبيعات والمالية.', 'اضغط <b>إضافة شريك</b>، ثم <b>إنشاء مفتاح</b> داخل بطاقته.', 'اختر الصلاحيات وعدد الطلبات المسموح. يمكنك حصر المفتاح بعناوين IP محددة.']],
      ['secret', 'انسخ المفتاح والسر', ['يظهر السر <b>مرة واحدة فقط</b>. أرسله للشريك بطريقة آمنة.', 'ضاع السر؟ اضغط <b>سر جديد</b>، فيتوقف القديم فوراً.', '<b>إيقاف</b> يعطّل المفتاح مؤقتاً، و<b>حذف</b> يلغيه نهائياً.']],
      ['usage', 'راقب الاستخدام', ['ترى عدد الطلبات ونسبة النجاح وأبطأ المسارات وأنشط الشركاء.', 'صفِّ السجل حسب المفتاح أو المسار أو الحالة أو التاريخ.', 'لا يحفظ السجل المفاتيح ولا أسماء الزبائن ولا عناوينهم.']],
      ['services', 'شغّل الخدمات واضبط الأسعار', ['أزل العلامة لإيقاف خدمة عن كل الشركاء خلال ثوانٍ.', 'اضبط هوامش المنتجات والشحن ورسوم المستودع. لا يراها الشركاء.', 'أضف رموز البلدان التي لا تريد الشحن إليها.']],
      ['warehouse', 'أدر المستودعات والطرود', ['غيّر عنوان المستودع أو أضف مستودعاً دون تعديل الكود.', 'سجّل وصول الطرد مع وزنه ومقاساته وصوره.', 'أنهِ طلبات الفحص والتغليف والتجميع من <b>أعمال بانتظارك</b>.']],
      ['shipping', 'اختر مزودي الشحن', ['شغّل المزود أو أوقفه بضغطة واحدة.', 'حدد هامشاً أو بلداناً خاصة بكل مزود.', 'شراء البوالص الحقيقية مقفل حتى يوافق المالك.']]
    ],
    cycle: 'الدورة الكاملة بمفتاح تجريبي', flow: [['استورد منتجاً', 'POST /products/import'], ['سجّل طرداً قادماً', 'POST /warehouse/inbound'], ['حاكِ وصول الطرد', 'POST /sandbox/parcels/{id}/arrive'], ['اطلب سعر الشحن', 'POST /shipping/quotes'], ['أنشئ الطلب', 'POST /orders'], ['أنشئ الشحنة والبوليصة', 'POST /shipping/shipments'], ['تتبّع الشحنة', 'GET /shipping/track/{number}']],
    notes: ['قبل الطلب بالمحفظة أضف رصيداً تجريبياً: ' + b('POST /sandbox/wallet/topup') + '.', 'أرسل ' + b('Idempotency-Key') + ' مع الطلبات والشحنات. أعد المحاولة بالقيمة نفسها فلا يتكرر الطلب.', 'ضع السر على خادمك فقط، ولا تضعه في تطبيق أو صفحة ويب.'],
    docs: 'التوثيق التفاعلي', docsText: 'افتح ' + b('/api/docs') + '، اضغط <b>Authorize</b>، الصق المفتاح والسر، ثم جرّب أي مسار بزر <b>Try it out</b>. التوقيع يُحسب تلقائياً.',
    help: 'إذا ظهر خطأ', errors: [['401', 'المفتاح أو السر أو التوقيع غير صحيح. تأكد أيضاً من ساعة الخادم.'], ['402', 'رصيد المحفظة لا يكفي، ولم يُنشأ أي طلب.'], ['403', 'المفتاح لا يملك الصلاحية، أو عنوان IP غير مسموح، أو الميزة مقفلة.'], ['409', 'الحالة تغيّرت: انتهى العرض أو شُحن الطلب. اقرأ ' + b('detail') + '.'], ['429', 'تجاوزت الحد. انتظر عدد الثواني في ' + b('Retry-After') + '.'], ['503', 'الخدمة متوقفة من لوحة الإدارة أو غير متاحة الآن.']]
  },
  en: {
    title: 'KINAN API guide', sub: 'Add a partner, manage its keys and try a complete order, with pictures.', state: 'The API is off by default. Screens come from a test server with made-up data, and real orders are still locked.', admin: 'For KINAN admins', dev: 'For the partner’s developer',
    steps: [
      ['key', 'Add a partner and create a key', ['Open <b>API Control Center</b> under Sales & Finance.', 'Press <b>Add partner</b>, then <b>Create key</b> on its card.', 'Choose the permissions and request limits. You can restrict the key to certain IP addresses.']],
      ['secret', 'Copy the key and the secret', ['The secret is shown <b>only once</b>. Send it to the partner safely.', 'Secret lost? Press <b>New secret</b>; the old one stops at once.', '<b>Pause</b> stops a key for now, <b>Delete</b> ends it for good.']],
      ['usage', 'Watch the usage', ['See requests, success rate, slowest endpoints and most active partners.', 'Filter the log by key, path, status or date.', 'The log never keeps keys, customer names or addresses.']],
      ['services', 'Switch services and set prices', ['Clear a tick to stop a service for every partner within seconds.', 'Set product and shipping markup and warehouse fees. Partners never see them.', 'Add the codes of countries you do not ship to.']],
      ['warehouse', 'Run warehouses and parcels', ['Change a warehouse address or add a warehouse without touching code.', 'Record a parcel’s arrival with weight, size and photos.', 'Finish checks, repacking and consolidation under <b>Work to do</b>.']],
      ['shipping', 'Choose shipping providers', ['Switch a provider on or off with one press.', 'Give a provider its own markup or countries.', 'Buying real labels stays locked until the owner approves it.']]
    ],
    cycle: 'The full cycle with a sandbox key', flow: [['Import a product', 'POST /products/import'], ['Announce a parcel', 'POST /warehouse/inbound'], ['Simulate its arrival', 'POST /sandbox/parcels/{id}/arrive'], ['Get shipping prices', 'POST /shipping/quotes'], ['Create the order', 'POST /orders'], ['Create shipment and label', 'POST /shipping/shipments'], ['Track it', 'GET /shipping/track/{number}']],
    notes: ['Before paying from the wallet, add test money: ' + b('POST /sandbox/wallet/topup') + '.', 'Send an ' + b('Idempotency-Key') + ' with orders and shipments. Retry with the same value and nothing is created twice.', 'Keep the secret on your server, never in an app or web page.'],
    docs: 'Interactive documentation', docsText: 'Open ' + b('/api/docs') + ', press <b>Authorize</b>, paste the key and secret, then use <b>Try it out</b> on any endpoint. Requests are signed for you.',
    help: 'When you see an error', errors: [['401', 'Wrong key, secret or signature. Check your server’s clock too.'], ['402', 'Not enough money in the wallet. No order was created.'], ['403', 'The key lacks the permission, the IP address is not allowed, or the feature is locked.'], ['409', 'Something changed: the quote expired or the order has shipped. Read ' + b('detail') + '.'], ['429', 'Limit reached. Wait the seconds given in ' + b('Retry-After') + '.'], ['503', 'Switched off in the admin panel, or unavailable right now.']]
  }
};

async function shots(browser, lang) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 760 }, deviceScaleFactor: 2 }); ctx.setDefaultTimeout(10000);
  await ctx.addCookies([{ name: 'sid', value: SESSION, url: BASE }]); await ctx.addInitScript((l) => localStorage.setItem('kinan_lang', l), lang);
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); const out = {};
  const take = async (name, sel, max = 620) => { await p.evaluate(() => scrollTo(0, 0)); const r = await p.locator(sel).first().boundingBox(); const y = await p.evaluate(() => scrollY); out[name] = `data:image/png;base64,${(await p.screenshot({ fullPage: true, clip: { x: r.x, y: r.y + y, width: r.width, height: Math.min(r.height, max) } })).toString('base64')}`; };
  await p.goto(`${BASE}/admin#api-center`); await p.waitForSelector('.apic [data-act="addkey"]');
  await p.click('[data-act="addkey"]'); await p.fill('dialog [name="label"]', 'Web shop'); await p.waitForTimeout(200); await take('key', '.apic dialog', 760);
  await p.click('dialog form .btn'); await p.waitForSelector('.secret');
  // The guide shows where the key appears, never a usable one, even from a test server
  await p.evaluate(() => { for (const c of document.querySelectorAll('.secret code')) c.textContent = `${c.textContent.slice(0, c.textContent.startsWith('kns_') ? 4 : 8)}${'•'.repeat(24)}`; }); await take('secret', '#apicbody', 440);
  await p.locator('[data-key]').last().locator('[data-act="delkey"]').click(); await p.waitForTimeout(500); // remove the key again
  for (const t of ['usage', 'services', 'warehouse', 'shipping']) { await p.click(`.apic [data-tab="${t}"]`); await p.waitForTimeout(900); await take(t, '#apicbody'); }
  await p.goto(`${BASE}/api/docs`); await p.waitForSelector('.opblock'); await p.locator('.scheme-container').scrollIntoViewIfNeeded(); 
  const r = await p.locator('.scheme-container').boundingBox(); const y = await p.evaluate(() => scrollY); out.docs = `data:image/png;base64,${(await p.screenshot({ fullPage: true, clip: { x: 0, y: r.y + y, width: 1180, height: 520 } })).toString('base64')}`;
  await ctx.close(); return out;
}
const css = `@page{size:A4;margin:14mm 14mm 16mm}*{box-sizing:border-box}body{margin:0;font:14px/1.65 "Instrument Sans","Noto Sans Arabic","IBM Plex Sans Arabic",system-ui,sans-serif;color:#172923}h1{font-size:32px;line-height:1.2;margin:0 0 8px}h2{font-size:20px;margin:0 0 6px}header{background:#172923;color:#fff;border-radius:14px;padding:20px 24px;margin-bottom:14px}header p{margin:0;font-size:16px;color:#dfe8e3}.state{background:#fff4cc;color:#5d4500;border-radius:10px;padding:10px 14px;margin:0 0 16px}.part{font-size:14px;font-weight:700;color:#036747;margin:0 0 12px}section{break-inside:avoid;margin-bottom:18px}section h2 i{font-style:normal;display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#036747;color:#fff;font-size:15px;margin-inline-end:8px}ul{margin:0 0 10px;padding-inline-start:20px}img{display:block;max-width:100%;max-height:84mm;margin:auto;border:1px solid #dce3df;border-radius:10px}.m{font:12.5px ui-monospace,Menlo,"DejaVu Sans Mono",monospace;background:#f0f3f1;border-radius:5px;padding:1px 5px}table{width:100%;border-collapse:collapse;margin-bottom:10px}td{padding:7px 6px;border-bottom:1px solid #dce3df;vertical-align:top}td:first-child{white-space:nowrap}.new{break-before:page}`;
function html(lang, s) {
  const t = T[lang]; const list = (a) => `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  return `<!DOCTYPE html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><meta charset="utf-8"><title>${t.title}</title><link rel="stylesheet" href="/assets/fonts.css"><style>${css}</style><header><h1>${t.title}</h1><p>${t.sub}</p></header><p class="state">${t.state}</p><p class="part">${t.admin}</p>
  ${t.steps.map(([k, h, x], i) => `<section><h2><i>${i + 1}</i>${h}</h2>${list(x)}<img src="${s[k]}" alt="${h}"></section>`).join('')}
  <div class="new"><p class="part">${t.dev}</p><section><h2>${t.cycle}</h2><table>${t.flow.map(([a, c], i) => `<tr><td>${i + 1}. ${a}</td><td>${b(c)}</td></tr>`).join('')}</table>${list(t.notes)}</section><section><h2>${t.docs}</h2><p>${t.docsText}</p><img src="${s.docs}" alt="${t.docs}"></section><section><h2>${t.help}</h2><table>${t.errors.map(([a, c]) => `<tr><td>${b(a)}</td><td>${c}</td></tr>`).join('')}</table></section></div></html>`;
}
(async () => {
  const browser = await chromium.launch();
  for (const lang of ['ar', 'en']) {
    const s = await shots(browser, lang); const p = await browser.newPage(); await p.goto(`${BASE}/assets/fonts.css`); // same origin, so the brand fonts load
    await p.setContent(html(lang, s), { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: path.join(OUT, `kinan-api-guide-${lang}.pdf`), format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#52605b">KINAN COMMERCE LTD · <span class="pageNumber"></span>/<span class="totalPages"></span></div>' });
    await p.close(); console.log(`kinan-api-guide-${lang}.pdf`);
  }
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
