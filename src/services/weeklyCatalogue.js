'use strict';

const db = require('../db');
const { config } = require('../config');
const catalog = require('./catalog');
const { CATEGORIES } = require('./shipping');
const { liveProducts } = require('../seo');
const { PDF } = require('../pdf');
const { matrix } = require('../../public/assets/qr');
const mailer = require('../mailer');

const WEEK = 7 * 86400e3;
const KEY = 'weekly_catalogue';
const PAGE_SIZE = 8;
const logo = require('fs').readFileSync(require('path').join(__dirname, '../../public/assets/logo-main-print.jpg'));
const brand = '#036747';
const origin = () => config.publicBaseUrl.replace(/\/$/, '');

function weekStart(now = Date.now()) {
  const local = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Malta', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now);
  const fields = Object.fromEntries(local.map(({ type, value }) => [type, value]));
  const day = new Date(Date.UTC(Number(fields.year), Number(fields.month) - 1, Number(fields.day)));
  return day.getTime() - ((day.getUTCDay() + 6) % 7) * 86400e3;
}

function midnightInMalta(date) {
  const offset = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Malta', timeZoneName: 'shortOffset' })
    .formatToParts(date).find(({ type }) => type === 'timeZoneName').value;
  return date - Number(offset.split('+')[1]) * 3600e3;
}

function assemble(week, listings, orders) {
  const from = midnightInMalta(week - WEEK);
  const to = midnightInMalta(week);
  const sold = new Map();
  for (const order of orders) {
    if (!(order.paid_at >= from && order.paid_at < to) || ['cancelled', 'refunded'].includes(order.status)) continue;
    for (const line of order.lines || []) {
      const qty = Number(line.qty);
      if (Number.isFinite(qty) && qty > 0) sold.set(line.listing_id, (sold.get(line.listing_id) || 0) + qty);
    }
  }
  const known = new Set(CATEGORIES.map(([id]) => id));
  const recent = [...listings].sort((a, b) => b.listed_at - a.listed_at || a.id.localeCompare(b.id));
  const sections = [];
  for (const [id, en, ar] of CATEGORIES) {
    const pool = recent.filter((p) => (known.has(p.category) ? p.category : 'other') === id);
    if (!pool.length) continue;
    const popular = pool.filter((p) => sold.has(p.id)).sort((a, b) => sold.get(b.id) - sold.get(a.id)).slice(0, 4);
    const popularIds = new Set(popular.map((p) => p.id));
    const items = [...popular.map((p) => ({ ...p, highlight: 'popular' })),
      ...pool.filter((p) => !popularIds.has(p.id)).slice(0, PAGE_SIZE - popular.length).map((p) => ({ ...p, highlight: 'recent' }))];
    sections.push({ id, en, ar, items });
  }
  return { week: new Date(week).toISOString().slice(0, 10), sections };
}

function build(week) {
  const available = liveProducts().filter(({ l }) => (l.skus || []).some((sku) => sku.stock > 0));
  const listings = available.map(({ l }) => ({
    id: l.id, category: l.category, listed_at: l.review?.decided_at || l.created_at || 0
  }));
  const from = midnightInMalta(week - WEEK);
  const to = midnightInMalta(week);
  const edition = assemble(week, listings, db.orders.peek((o) => o.paid_at >= from && o.paid_at < to));
  for (const section of edition.sections) {
    section.items = section.items.flatMap((item) => {
      try {
        const p = catalog.buyerListing(item.id);
        const price = Math.min(...p.skus.filter((sku) => sku.in_stock).map((sku) => sku.price));
        if (!Number.isFinite(price)) return [];
        return [{ ...item, title: p.title, title_ar: p.title_ar, images: (p.images || []).slice(0, 1),
          min_price: price, currency: p.currency || config.currency, shop: p.shop && { name: p.shop.name } }];
      } catch (error) {
        if (error.status !== 404) throw error;
        return [];
      }
    });
  }
  return edition;
}

let preview;
const hasProducts = (edition) => edition.sections.some((section) => section.items.length);
function current(now = Date.now()) {
  const week = weekStart(now);
  const stored = db.settings.get(KEY)?.edition;
  if (stored?.week === new Date(week).toISOString().slice(0, 10)) return stored;
  if (!preview || preview.week !== week || now - preview.at > 60000) preview = { week, at: now, edition: build(week) };
  return preview.edition;
}

function qr(pdf, url, x, y, size) {
  const modules = matrix(url);
  const cell = size / (modules.length + 8);
  pdf.rect(x, y, size, size, { fill: '#ffffff' });
  const commands = [];
  modules.forEach((row, yy) => row.forEach((dark, xx) => {
    if (dark) commands.push(`M ${xx} ${yy} H ${xx + 1} V ${yy + 1} H ${xx} Z`);
  }));
  pdf.path(commands.join(' '), x + cell * 4, y + cell * 4, cell, { fill: '#172923' });
}

function readerPreferences(user = {}, fallbackLanguage = 'en') {
  const { isPublicMarket } = require('../countries');
  const fx = require('./fx');
  const savedCountry = user.addresses?.find((address) => address.id === user.address_selected)?.country_code;
  const country = [user.delivery_country, savedCountry].find(isPublicMarket) || null;
  const preferred = fx.CHARGE.includes(user.display_currency) ? user.display_currency : null;
  const selected = preferred || (country && fx.currencyFor(country)) || config.currency.toUpperCase();
  const currency = fx.chargeRate(selected) ? selected : config.currency.toUpperCase();
  const language = [user.lang, user.weekly_catalogue_lang, fallbackLanguage].find((lang) => lang === 'ar' || lang === 'en') || 'en';
  return { country, currency, language, rate: fx.chargeRate(currency) || 1 };
}

function personalize(edition, { country, currency, rate, language }) {
  const ids = edition.sections.flatMap((section) => section.items.map((p) => p.id));
  const live = new Map(catalog.browse({ ids, limit: 100, country }).items.map((p) => [p.id, p]));
  const sections = edition.sections.map((section) => ({ ...section, items: section.items.flatMap((product) => {
    const match = live.get(product.id);
    if (!match) return [];
    const inStock = match.skus.filter((sku) => sku.in_stock);
    if (!inStock.length) return [];
    const price = Math.min(...inStock.map((sku) => sku.price));
    const delivered = country && price === match.min_price ? match.delivered_price : undefined;
    const base = (match.currency || config.currency).toUpperCase();
    const converted = base === config.currency.toUpperCase();
    return [{ ...product, title: match.title, title_ar: match.title_ar, images: (match.images || []).slice(0, 1),
      min_price: Math.round((delivered ?? price) * (converted ? rate : 1) * 100) / 100,
      currency: converted ? currency : base, delivered: delivered != null }];
  }) })).filter((section) => section.items.length);
  return { week: edition.week, language, country, sections };
}

const pdfFiles = new Map();
async function download(edition, preferences, { sample = false } = {}) {
  const key = JSON.stringify([edition, preferences, sample]);
  if (pdfFiles.has(key)) return pdfFiles.get(key);
  const task = require('./cataloguePhotos').editionPhotos(edition)
    .then((photos) => formatPdf(edition, preferences.language, { sample, photos }));
  if (pdfFiles.size >= 8) pdfFiles.delete(pdfFiles.keys().next().value);
  pdfFiles.set(key, task);
  try { return await task; }
  catch (error) { pdfFiles.delete(key); throw error; }
}

function formatPdf(edition, lang = 'en', { sample = false, photos = new Map() } = {}) {
  const ar = lang === 'ar';
  const label = (en, arabic) => ar ? arabic : en;
  const pdf = new PDF({ width: 612, height: 792, title: 'KINAN Weekly Catalogue', author: 'KINAN COMMERCE LTD', arabicTypeface: ar });
  const align = ar ? 'right' : 'left';
  const edge = ar ? 576 : 36;
  const pages = edition.sections.filter((section) => section.items.length);
  const country = edition.country && (ar ? require('../countries').countryNameAr(edition.country) : require('../countries').countryName(edition.country));
  const footer = (n) => {
    pdf.text(label('KINAN.shop · Catalogue', 'كتالوج KINAN.shop'), edge, 773, { align, size: 8, color: '#55655e' });
    pdf.text(String(n), ar ? 36 : 576, 773, { align: ar ? 'left' : 'right', size: 8, color: '#55655e' });
    pdf.rect(26, 782, 392, 10, { fill: brand });
    pdf.rect(418, 782, 168, 10, { fill: '#ffbd00' });
  };
  const catalogueUrl = origin() + '/catalogue';
  const productUrl = (p) => sample ? catalogueUrl : origin() + '/p/' + encodeURIComponent(p.id);
  const picture = (p, x, y, w, h) => {
    pdf.rect(x, y, w, h, { fill: '#e8f3ec', radius: 5 });
    const data = photos.get(p.id);
    if (data) { try { pdf.imageCover(data, x, y, w, h); return; } catch { /* use the QR when the source image is invalid */ } }
    pdf.text('KINAN.shop', x + w / 2, y + h / 2, { align: 'center', size: 12, color: brand, bold: true });
  };

  pdf.imageCover(logo, ar ? 540 : 36, 16, 36, 36);
  pdf.text('KINAN.shop', ar ? 529 : 83, 43, { size: 23, align, bold: true });
  pdf.text(label('Weekly catalogue', 'الكتالوج الأسبوعي'), edge, 111, { size: 31, align, bold: true });
  pdf.text(label('Latest arrivals and the most ordered products', 'أحدث المنتجات والأكثر طلبًا'), edge, 137, { align, size: 12, color: '#55655e' });
  pdf.text([sample ? label('TEST EDITION', 'نسخة اختبار') : '', edition.week, country].filter(Boolean).join(' · '),
    edge, 163, { align, size: 11, bold: true, color: brand });
  const all = pages.flatMap((section) => section.items);
  const cover = [...all.filter((p) => photos.has(p.id)), ...all.filter((p) => !photos.has(p.id))].slice(0, 4);
  cover.forEach((p, index) => {
    const col = index % 2;
    picture(p, (ar ? 576 - 196 - col * 205 : 36 + col * 205), 185 + Math.floor(index / 2) * 151, 196, 143);
  });
  pdf.rect(26, 502, 560, 246, { fill: '#e8f3ec' });
  pdf.text(label('Browse this week’s selection', 'تصفّح اختيارات هذا الأسبوع'), edge, 649, { align, size: 15, bold: true });
  pdf.text(label('Scan a product code to view the item in KINAN Shop.', 'امسح رمز المنتج لعرضه في متجر KINAN.'), edge, 675, { align, size: 10 });
  qr(pdf, catalogueUrl, ar ? 45 : 475, 651, 83);
  footer(1);

  for (const [sectionIndex, section] of pages.entries()) {
    pdf.addPage();
    pdf.text(ar ? section.ar : section.en, edge, 37, { align, size: 21, bold: true });
    pdf.line(36, 51, 576, 51, { color: brand, width: 2 });
    for (const [i, p] of section.items.entries()) {
      const col = ar ? 3 - i % 4 : i % 4;
      const x = 36 + col * 137;
      const y = 62 + Math.floor(i / 4) * 331;
      const w = 129;
      const tx = ar ? x + w - 8 : x + 8;
      pdf.rect(x, y, w, 320, { fill: '#ffffff', stroke: '#e3e9e4', radius: 6 });
      picture(p, x + 1, y + 1, w - 2, 191);
      const title = ar ? p.title_ar || p.title : p.title;
      const titleSize = ar ? 11 : 9.5;
      const lines = pdf.wrap(title, w - 16, titleSize, true);
      lines.slice(0, 3).forEach((line, n) => pdf.text(n === 2 && lines.length > 3 ? line.slice(0, -2) + '…' : line,
        tx, y + 210 + n * 13, { align, size: titleSize, bold: true }));
      const price = new Intl.NumberFormat('en-GB', { style: 'currency', currency: String(p.currency).toUpperCase() }).format(p.min_price);
      pdf.text(price, tx, y + 264, { align, size: 10, bold: true, color: brand });
      pdf.text(p.delivered ? label('Delivered price', 'السعر مع التوصيل') : label('Excludes shipping', 'دون الشحن'),
        tx, y + 279, { align, size: ar ? 9 : 7.5, color: '#43574d' });
      pdf.text(p.highlight === 'popular' ? label('Most ordered', 'الأكثر طلباً') : label('Latest arrivals', 'وصل حديثاً'),
        tx, y + 305, { align, size: ar ? 9 : 7.5, color: '#43574d' });
      qr(pdf, productUrl(p), ar ? x + 5 : x + w - 44, y + 246, 40);
    }
    footer(sectionIndex + 2);
  }

  pdf.addPage();
  pdf.rect(26, 26, 560, 728, { fill: brand, radius: 15 });
  pdf.imageCover(logo, 279, 154, 54, 54);
  pdf.text('KINAN.shop', 306, 260, { align: 'center', size: 43, color: '#ffffff', bold: true });
  pdf.text(label('Discover more products in KINAN Shop', 'اكتشف المزيد من المنتجات في متجر KINAN'), 306, 308,
    { align: 'center', size: 16, color: '#ffffff' });
  pdf.text(label('Check the current price and delivery at checkout.', 'تحقّق من السعر الحالي والتوصيل عند الدفع.'), 306, 335,
    { align: 'center', size: 11, color: '#e8f3ec' });
  qr(pdf, catalogueUrl, 248, 387, 116);
  footer(pages.length + 2);
  return { name: ['KINAN-catalogue', edition.week, ar ? 'ar' : 'en'].join('-') + '.pdf', body: pdf.toBuffer() };
}

function deliver(user, file, edition, test = false) {
  const name = `${test ? '[TEST] ' : ''}KINAN weekly catalogue · ${edition.week}`;
  return mailer.send({ to: user.email, key: test ? undefined : `weekly-catalogue:${edition.week}:${user.id}`, kind: 'weekly_catalogue',
    lang: readerPreferences(user).language, subject: name, title: name,
    lines: ['Browse this week’s latest and most ordered products in the attached PDF.',
      'You can stop weekly emails in the catalogue page when signed in.'],
    button: { text: 'Open catalogue and email preferences', url: `${origin()}/catalogue` },
    ar: { subject: `${test ? '[TEST] ' : ''}كتالوج KINAN الأسبوعي · ${edition.week}`, title: 'كتالوج KINAN الأسبوعي',
      lines: ['تصفح أحدث المنتجات والأكثر طلبًا في ملف PDF المرفق.', 'يمكنك إيقاف الرسائل الأسبوعية من صفحة الكتالوج بعد تسجيل الدخول.'],
      button: { text: 'فتح الكتالوج وتفضيلات البريد', url: `${origin()}/catalogue` } },
    attachments: [{ name: file.name, content: file.body.toString('base64') }] });
}

let running = false;
async function tick(now = Date.now()) {
  if (running) return;
  running = true;
  try {
    const edition = current(now);
    if (!hasProducts(edition)) return;
    if (db.settings.get(KEY)?.edition?.week !== edition.week) {
      if (db.settings.get(KEY)) db.settings.update(KEY, { edition });
      else db.settings.insert({ id: KEY, edition });
      await db.flush();
    }
    const localHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Malta', hour: '2-digit', hourCycle: 'h23' }).format(now));
    const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Malta', weekday: 'short' }).format(now);
    if ((day === 'Mon' && localHour < 9) || !mailer.enabled()) return;
    const pending = db.users.all((u) => u.role === 'buyer' && u.status === 'active' && u.weekly_catalogue === true &&
      u.email && !u.email.endsWith('.invalid') && u.weekly_catalogue_attempt !== edition.week).slice(0, 20);
    const files = new Map();
    for (const { id } of pending) {
      const user = db.users.get(id);
      if (!user || user.status !== 'active' || user.weekly_catalogue !== true || user.weekly_catalogue_attempt === edition.week) continue;
      const preferences = readerPreferences(user);
      const key = JSON.stringify(preferences);
      if (!files.has(key)) {
        const personal = personalize(edition, preferences);
        files.set(key, hasProducts(personal) ? await download(personal, preferences) : null);
      }
      const file = files.get(key);
      if (!file) continue;
      // Record the attempt before any network call, so a crash after provider acceptance cannot send twice.
      db.users.update(id, { weekly_catalogue_attempt: edition.week });
      await db.flush();
      if (db.users.get(id)?.weekly_catalogue === true) await deliver(user, file, edition);
    }
  } finally { running = false; }
}

module.exports = { PAGE_SIZE, weekStart, assemble, current, readerPreferences, personalize, download, formatPdf, deliver, tick };
