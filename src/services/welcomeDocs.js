// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * The stamped letters that go with the first emails: the customer's welcome letter and the seller's welcome letter.
 * Each states which version of the terms was accepted and when, ONLY when that acceptance is on record.
 * Both are letters from KINAN COMMERCE LTD, so they carry the company stamp (docs/BRAND_STAMPS.md): the seller stamp is
 * for verified sellers only. In the person's language; both languages when it is not known.
 */
const db = require('../db');
const { config, companyFooter } = require('../config');

const INK = '#172923'; const MUTED = '#55655e'; const LINE = '#e3e9e4';
const stampDate = (t) => `${new Date(t).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
const site = () => (/^https:\/\//.test(config.publicBaseUrl || '') ? config.publicBaseUrl.replace(/\/$/, '') : 'https://kinan.shop');
/** An Arabic name inside an English line would turn the line around. */
const dear = (name) => (/[\u0590-\u08FF]/.test(name) || !name ? 'Dear customer,' : `Dear ${name},`);
const pagesFor = (lang) => (lang === 'ar' ? ['ar'] : lang === 'en' ? ['en'] : ['ar', 'en']);

function letter({ title, seller, lang, name, pages }) {
  const { PDF } = require('../pdf'); const ops = require('./ops');
  const accent = seller ? '#48278C' : '#036747'; const soft = seller ? '#f1ecfa' : '#e8f3ec';
  const doc = new PDF({ title, author: config.operator.name || 'Kinan', arabicTypeface: true });
  const L = 52; const R = doc.w - 52;
  pagesFor(lang).forEach((code, i) => {
    if (i) doc.addPage();
    const p = pages[code]; const ar = code === 'ar';
    const X = ar ? R : L; const align = ar ? 'right' : 'left'; let y = 132;
    ops.drawLogo(doc, L, 40, 46, seller);
    doc.text('KINAN', L + 56, 72, { size: 24, bold: true, color: INK });
    doc.text(seller ? 'Seller Center' : 'Shop', R, 70, { size: 12, bold: true, color: accent, align: 'right' });
    doc.line(L, 100, R, 100, { color: LINE });
    const para = (t, { size = 11, bold = false, color = INK, gap = 10 } = {}) => { for (const ln of doc.wrap(t, R - L, size, bold)) { doc.text(ln, X, y, { size, bold, color, align }); y += size * 1.65; } y += gap; };
    para(p.title, { size: 20, bold: true, color: accent, gap: 6 });
    p.intro.forEach((t) => para(t));
    // Facts: label on the reading side, value opposite
    const rowH = 27; doc.rect(L, y, R - L, p.facts.length * rowH + 12, { fill: soft, radius: 10 }); y += 24;
    for (const [k, v] of p.facts) {
      doc.text(k, ar ? R - 14 : L + 14, y, { size: 10, color: MUTED, align });
      const size = Math.min(11, 11 * 300 / (doc.width(v, 11, true) || 1));
      doc.text(v, ar ? L + 14 : R - 14, y, { size, bold: true, align: ar ? 'left' : 'right' }); y += rowH;
    }
    y += 16;
    if (p.termsTitle) para(p.termsTitle, { size: 13, bold: true, color: accent, gap: 2 });
    p.terms.forEach((t) => para(t, { gap: 6 }));
    y += 8;
    para(p.closing, { bold: true, gap: 4 }); para(config.operator.name || 'KINAN', { size: 10, color: MUTED });
    if (ops.approvedStampIssuer()) doc.image(ops.stampImage('company'), ar ? R - 100 : L, y, 100, 100);
    const legal = doc.wrap(companyFooter(), R - L, 7.5); const fy = doc.h - 44 - legal.length * 10;
    doc.line(L, fy - 14, R, fy - 14, { color: LINE, width: 0.6 });
    doc.text(`${config.operator.email || 'support@kinan.shop'} · ${site().replace(/^https:\/\//, '')}`, L, fy, { size: 8, color: MUTED });
    legal.forEach((t, n) => doc.text(t, L, fy + 14 + n * 10, { size: 7.5, color: MUTED }));
  });
  return { name, body: doc.toBuffer() };
}

function customerLetter(u) {
  const t = u.terms?.accepted_at ? u.terms : null; const name = u.name || u.email || '';
  return letter({ title: `Welcome to Kinan ${u.kinan_id}`, lang: u.lang, name: `Kinan-welcome-${u.kinan_id}.pdf`, pages: {
    en: { title: 'Welcome to Kinan', intro: [dear(name), 'Congratulations and thank you for joining. Your account is open, and one Kinan ID now identifies you across Kinan.'],
      facts: [['Account', u.email || u.phone || ''], ['Kinan ID', u.kinan_id], ['Member since', stampDate(u.created_at)], ...(t ? [['Terms of Service version', t.version], ['Terms accepted', stampDate(t.accepted_at)]] : [])],
      termsTitle: t ? 'Your agreement to the terms' : '', terms: t ? [`When you created this account you agreed to the Kinan Terms of Service and Privacy Policy. This letter confirms the version and time on our records. Read them at ${site()}/terms and ${site()}/privacy.`, 'Your statutory rights are not affected.'] : [`The Terms of Service are at ${site()}/terms.`],
      closing: 'Welcome to the Kinan family.' },
    ar: { title: 'أهلًا بك في Kinan', intro: [`مرحبًا ${name}،`, 'نهنئك ونشكرك على انضمامك. حسابك مفتوح الآن، ولك معرّف واحد يعرّف بك في كل منصات Kinan.'],
      facts: [['الحساب', u.email || u.phone || ''], ['معرّف Kinan', u.kinan_id], ['تاريخ الانضمام', stampDate(u.created_at)], ...(t ? [['إصدار شروط الخدمة', t.version], ['تاريخ الموافقة', stampDate(t.accepted_at)]] : [])],
      termsTitle: t ? 'موافقتك على الشروط' : '', terms: t ? ['عند إنشاء هذا الحساب وافقت على شروط الخدمة وسياسة الخصوصية في Kinan. تؤكد هذه الرسالة الإصدار والوقت المسجّلين لدينا. تجد النص الكامل في الصفحتين:', `${site()}/terms`, `${site()}/privacy`, 'لا يؤثر ذلك في حقوقك القانونية.'] : ['تجد شروط الخدمة في الصفحة:', `${site()}/terms`],
      closing: 'أهلًا بك في عائلة Kinan.' }
  } });
}

function sellerLetter(s) {
  const u = db.users.get(s.user_id) || {}; const t = s.terms?.accepted_at ? s.terms : null; const name = u.name || s.shop_name || '';
  return letter({ title: `Welcome to Kinan Seller ${u.kinan_id || s.id}`, seller: true, lang: u.lang, name: `Kinan-seller-welcome-${u.kinan_id || s.id}.pdf`, pages: {
    en: { title: 'Welcome to Kinan Seller', intro: [dear(name), 'Congratulations on registering your shop with Kinan. The next step is identity verification; your shop opens once Kinan approves it.'],
      facts: [['Shop', s.shop_name || ''], ['Account', u.email || ''], ['Kinan ID', u.kinan_id || ''], ['Seller ID', s.id], ...(t ? [['Seller Terms version', t.version], ['Terms accepted', stampDate(t.accepted_at)]] : [])],
      termsTitle: t ? 'Your agreement to the Seller Terms' : '', terms: t ? [`You read and accepted the Kinan Seller Terms, and confirmed that you will only sell legal, safe and genuine products. Read them at ${site()}/seller-terms.`, 'This letter confirms your registration. It is not a verified-seller certificate.'] : [`The Seller Terms are at ${site()}/seller-terms.`],
      closing: 'We wish you every success.' },
    ar: { title: 'أهلًا بك في Kinan Seller', intro: [`مرحبًا ${name}،`, 'نهنئك على تسجيل متجرك في Kinan. الخطوة التالية هي توثيق هويتك، ويُفتح متجرك بعد موافقة Kinan.'],
      facts: [['المتجر', s.shop_name || ''], ['الحساب', u.email || ''], ['معرّف Kinan', u.kinan_id || ''], ['رقم البائع', s.id], ...(t ? [['إصدار شروط البائعين', t.version], ['تاريخ الموافقة', stampDate(t.accepted_at)]] : [])],
      termsTitle: t ? 'موافقتك على شروط البائعين' : '', terms: t ? ['قرأت شروط البائعين في Kinan ووافقت عليها، وأكدت أنك لن تبيع إلا منتجات قانونية وآمنة وأصلية. تجد النص الكامل في الصفحة:', `${site()}/seller-terms`, 'تؤكد هذه الرسالة تسجيلك، وليست شهادة بائع موثّق.'] : ['تجد شروط البائعين في الصفحة:', `${site()}/seller-terms`],
      closing: 'نتمنى لك كل النجاح.' }
  } });
}

// ---------- email attachments ----------
const attach = (f) => ({ name: f.name, content: f.body.toString('base64') });
/** A ready-made guide in the person's language (both when unknown). */
const GUIDES = { seller: ['public/assets/kinan-seller-guide', 'Kinan-seller-guide'], partner: ['public/assets/kinan-partner-guide', 'Kinan-partner-guide'], api: ['docs/public-api/kinan-api-developer-guide', 'Kinan-API-guide'] };
function guides(kind, lang) {
  const [file, name] = GUIDES[kind];
  return pagesFor(lang).map((l) => attach({ name: `${name}-${l}.pdf`, body: require('fs').readFileSync(require('path').join(__dirname, '..', '..', `${file}-${l}.pdf`)) }));
}

module.exports = { customerLetter, sellerLetter, attach, guides };
