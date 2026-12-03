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
const PAGE_SIZE = 6;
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
    const popular = pool.filter((p) => sold.has(p.id)).sort((a, b) => sold.get(b.id) - sold.get(a.id)).slice(0, 3);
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

let pdfEdition;
const pdfFiles = new Map();
function download(edition, lang) {
  const language = lang === 'ar' ? 'ar' : 'en';
  const key = JSON.stringify(edition);
  if (key !== pdfEdition) { pdfEdition = key; pdfFiles.clear(); }
  if (!pdfFiles.has(language)) pdfFiles.set(language, formatPdf(edition, language));
  return pdfFiles.get(language);
}

function formatPdf(edition, lang = 'en', { sample = false } = {}) {
  const ar = lang === 'ar';
  const pdf = new PDF({ title: 'KINAN Weekly Catalogue', author: 'KINAN COMMERCE LTD' });
  const align = ar ? 'right' : 'left';
  const edge = ar ? 551 : 44;
  const pages = edition.sections.filter((section) => section.items.length);
  for (const [index, section] of (pages.length ? pages : [{ en: 'Catalogue', ar: 'الكتالوج', items: [] }]).entries()) {
    if (index) pdf.addPage();
    pdf.rect(0, 0, pdf.w, 151, { fill: brand });
    pdf.text('KINAN.shop', edge, 48, { size: 25, align, color: '#ffffff', bold: true });
    pdf.text(sample ? (ar ? 'نسخة اختبار' : 'TEST EDITION') : (ar ? 'الكتالوج الأسبوعي' : 'Weekly catalogue'), edge, 76, { align, color: '#e8f3ec', size: 12 });
    pdf.text(edition.week, edge, 100, { align, size: 11, color: '#e8f3ec' });
    pdf.text(ar ? section.ar : section.en, edge, 133, { align, size: 21, bold: true, color: '#ffffff' });
    for (const [i, p] of section.items.entries()) {
      const y = 172 + i * 99;
      const codeX = ar ? 57 : 470;
      const match = /^\/img\/l\/[^/]+\/(\d+)(?:\?|$)/.exec(p.images?.[0] || '');
      const photo = match && catalog.imageData('l', p.id, Number(match[1]));
      const jpeg = photo?.type === 'image/jpeg' && photo.body.length <= 120 * 1024 ? photo.body : null;
      const textX = ar ? (jpeg ? 456 : 534) : (jpeg ? 139 : 61);
      pdf.rect(44, y, 507, 86, { fill: i % 2 ? '#f5f7f4' : '#e8f3ec', radius: 8 });
      pdf.text(p.highlight === 'popular' ? (ar ? 'الأكثر طلباً' : 'Most ordered') : (ar ? 'وصل حديثاً' : 'Latest arrivals'),
        textX, y + 20, { align, size: 9, color: brand, bold: true });
      const title = ar ? p.title_ar || p.title : p.title;
      if (jpeg) {
        try { pdf.image(jpeg, ar ? 473 : 57, y + 9, 68, 68); } catch { /* a bad catalogue photo must not delay the edition */ }
      }
      const lines = pdf.wrap(title, jpeg ? 315 : 390, 13, true);
      lines.slice(0, 2).forEach((line, n) => pdf.text(line, textX, y + 39 + n * 15, { align, size: 13, bold: true }));
      pdf.text(`${String(p.currency).toUpperCase()} ${p.min_price.toFixed(2)}`, textX, y + 73, { align, size: 11 });
      qr(pdf, sample ? `${origin()}/catalogue` : `${origin()}/p/${encodeURIComponent(p.id)}`, codeX, y + 9, 68);
    }
    if (!section.items.length) pdf.text(ar ? 'لا توجد منتجات متاحة لهذا الإصدار' : 'No products in this edition', edge, 197, { align, size: 13 });
    pdf.line(44, 785, 551, 785);
    pdf.text(ar ? 'سعر المنتج دون الشحن. السعر النهائي يظهر عند الدفع.' : 'Product prices exclude shipping. Final prices are shown at checkout.', edge, 806, { align, size: 9, color: '#55655e' });
    pdf.text(String(index + 1), ar ? 44 : 551, 827, { align: ar ? 'left' : 'right', size: 9, color: '#55655e' });
  }
  return { name: `KINAN-catalogue-${edition.week}-${ar ? 'ar' : 'en'}.pdf`, body: pdf.toBuffer() };
}

function deliver(user, file, edition, test = false) {
  const name = `${test ? '[TEST] ' : ''}KINAN weekly catalogue · ${edition.week}`;
  return mailer.send({ to: user.email, key: test ? undefined : `weekly-catalogue:${edition.week}:${user.id}`, kind: 'weekly_catalogue',
    lang: user.weekly_catalogue_lang || user.lang || 'en', subject: name, title: name,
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
      const lang = (user.weekly_catalogue_lang || user.lang) === 'ar' ? 'ar' : 'en';
      if (!files.has(lang)) files.set(lang, download(edition, lang));
      // Record the attempt before any network call, so a crash after provider acceptance cannot send twice.
      db.users.update(id, { weekly_catalogue_attempt: edition.week });
      await db.flush();
      if (db.users.get(id)?.weekly_catalogue === true) await deliver(user, files.get(lang), edition);
    }
  } finally { running = false; }
}

module.exports = { PAGE_SIZE, weekStart, assemble, current, download, formatPdf, deliver, tick };
