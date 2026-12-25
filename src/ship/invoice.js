// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship invoice as a PDF, in ONE language: the customer's (Arabic, laid out right to left, or English).
 *
 * Contents: invoice and booking numbers, dates, payment, sender and receiver, route, carrier and service,
 * delivery time, parcels (weight and size), the goods declared for customs, tracking numbers once booked,
 * the charges (shipping, import duty, import tax, clearance) and the total, refunds, and the company's
 * legal details. The company stamp is printed only for the registered company (same rule as shop invoices)
 * and only on a booking that was paid with real money; a demo payment is marked as such and is never stamped.
 *
 * Available once a booking has been paid (`payment.paid_at`). Nothing here charges or changes the booking.
 */
const { carrierName, service } = require('../services/carriers/publicNames');
const fs = require('fs');
const path = require('path');
const { config, companyFooter } = require('../config');
const { PDF } = require('../pdf');
const { httpError } = require('../auth');

const INK = '#172923'; const MUTED = '#55655e'; const NAVY = '#10264d'; const SOFT = '#e7ecf5'; const LINE = '#e3e9e4';
const day = (t) => new Date(t).toISOString().slice(0, 10);
const eur = (minor) => `€${(Math.round(Number(minor) || 0) / 100).toFixed(2)}`;

let LOGO;
const logo = () => LOGO || (LOGO = fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'ship-logo.jpg')));

const TEXT = {
  en: {
    tagline: 'Door to door · Delivered Duty Paid (DDP)', title: 'INVOICE', no: 'Invoice no.', date: 'Invoice date', booking: 'Booking', booked: 'Booked on',
    demo: 'DEMO — no money was received. Not a tax invoice.', paid: (d, test) => `PAID ${d} by card${test ? ' (test mode)' : ''}`,
    refunded: (d) => `Paid ${d} by card · REFUNDED in full`, refunding: (d) => `Paid ${d} by card · refund in progress`,
    sender: 'SENDER', receiver: 'RECEIVER', shipment: 'SHIPMENT', route: 'Route', to: 'to', carrier: 'Carrier and service', time: 'Delivery time',
    days: (a, b) => (a === b ? `${b} working days` : `${a}–${b} working days`), terms: 'Terms', termsV: 'DDP, door to door — the receiver pays nothing on delivery',
    dropoff: { tagline: 'Delivered Duty Paid (DDP)', termsV: 'DDP, handed in by the sender — the receiver pays nothing on delivery', shipping: 'Shipping' },
    dap: { tagline: 'International postal delivery', termsV: 'DAP — duty and tax not included; the receiver may pay them' },
    weight: 'Chargeable weight', kg: 'kg', cm: 'cm', tracking: 'Tracking', parcel: 'Parcel', pWeight: 'Weight', pSize: 'Size (L × W × H)',
    goods: 'Goods (customs)', goodsValue: 'Declared value', kinds: (n) => `${n} kind${n === 1 ? '' : 's'} of goods`,
    charges: 'CHARGES', shipping: 'Door-to-door shipping', duty: 'Import duty (prepaid, DDP)', tax: 'Import VAT / tax (prepaid, DDP)',
    clearance: 'Customs clearance', dutiesTaxes: 'Duties and taxes (prepaid, DDP)', total: 'Total paid (EUR)', refundedRow: 'Refunded',
    estimated: 'Duties and taxes were calculated when booking and are paid by Kinan to the destination customs. If customs charge more, Kinan pays the difference; the receiver is never asked to pay.',
    thanks: 'Thank you for shipping with Kinan Ship', questions: (mail, ref) => `Questions? ${mail} · kinan.shop/ship · booking ${ref}`,
    file: 'Kinan-Ship-invoice'
  },
  ar: {
    tagline: 'من الباب إلى الباب · خالص الرسوم (DDP)', title: 'فاتورة', no: 'رقم الفاتورة', date: 'تاريخ الفاتورة', booking: 'رقم الحجز', booked: 'تاريخ الحجز',
    demo: 'نسخة تجريبية — لم يُستلم أي مبلغ، وليست فاتورة ضريبية.', paid: (d, test) => `مدفوعة بالبطاقة بتاريخ ${d}${test ? ' (وضع الاختبار)' : ''}`,
    refunded: (d) => `دُفعت بالبطاقة بتاريخ ${d} · تم استرداد المبلغ كاملاً`, refunding: (d) => `دُفعت بالبطاقة بتاريخ ${d} · الاسترداد قيد التنفيذ`,
    sender: 'المرسل', receiver: 'المستلم', shipment: 'تفاصيل الشحنة', route: 'المسار', to: 'إلى', carrier: 'شركة الشحن والخدمة', time: 'مدة التوصيل',
    days: (a, b) => (a === b ? `${b} أيام عمل` : `من ${a} إلى ${b} أيام عمل`), terms: 'شروط التسليم', termsV: 'خالص الرسوم (DDP) من الباب إلى الباب — لا يدفع المستلم شيئًا عند الاستلام',
    dropoff: { tagline: 'خالص الرسوم (DDP)', termsV: 'خالص الرسوم (DDP)، يسلّم المرسل الطرد — لا يدفع المستلم شيئًا عند الاستلام', shipping: 'الشحن' },
    dap: { tagline: 'توصيل بريدي دولي', termsV: 'الرسوم والضرائب غير مشمولة (DAP) — قد يدفعها المستلم' },
    weight: 'الوزن المحتسب', kg: 'كغ', cm: 'سم', tracking: 'رقم التتبع', parcel: 'الطرد', pWeight: 'الوزن', pSize: 'المقاس (طول × عرض × ارتفاع)',
    goods: 'البضائع (للجمارك)', goodsValue: 'القيمة المصرّح بها', kinds: (n) => `${n} ${n === 1 ? 'صنف' : 'أصناف'}`,
    charges: 'التكاليف', shipping: 'الشحن من الباب إلى الباب', duty: 'الرسوم الجمركية (مدفوعة مسبقًا)', tax: 'ضريبة الاستيراد (مدفوعة مسبقًا)',
    clearance: 'التخليص الجمركي', dutiesTaxes: 'الرسوم والضرائب (مدفوعة مسبقًا)', total: 'الإجمالي المدفوع (يورو)', refundedRow: 'المبلغ المسترد',
    estimated: 'حُسبت الرسوم والضرائب عند الحجز، وتدفعها Kinan لجمارك بلد الوصول. إذا طلبت الجمارك أكثر تدفع Kinan الفرق، ولا يُطلب من المستلم دفع أي شيء.',
    thanks: 'شكرًا لشحنك مع Kinan Ship', questions: (mail, ref) => `للاستفسار: ${mail} · kinan.shop/ship · الحجز ${ref}`,
    file: 'Kinan-Ship-invoice'
  }
};
const LANGS = Object.keys(TEXT);
const langOr = (lang, fallback = 'en') => (LANGS.includes(lang) ? lang : LANGS.includes(fallback) ? fallback : 'en');

/** Invoice number shown to the customer: KSI-<year paid>-<booking ref without KS>. */
const invoiceNo = (b) => `KSI-${new Date(b.payment.paid_at).getUTCFullYear()}-${String(b.ref).replace(/^KS/, '')}`;

const countryName = (code, lang) => {
  const row = require('./quotes').shipCountries().find(([c]) => c === code);
  return row ? (lang === 'ar' ? row[2] || row[1] : row[1]) : code;
};

/** May an invoice be issued for this booking? Only once it was paid. */
const invoiceReady = (b) => Boolean(b && b.payment && b.payment.paid_at);

/** True when the stamp may go on this invoice: registered company, and a real (Stripe) payment. */
function stampAllowed(b) {
  const ops = require('../services/ops');
  return ops.approvedStampIssuer() && b.payment.provider === 'stripe' && b.payment.mode !== 'demo' && !b.demo;
}

/**
 * @param b     the booking
 * @param lang  'ar' or 'en'; anything else falls back to the language saved with the booking, then English
 */
function invoicePdf(b, lang) {
  if (!invoiceReady(b)) throw httpError(409, 'The invoice is available once the booking is paid');
  const L10 = langOr(lang, b.lang); const T = b.option.dropoff ? { ...TEXT[L10], ...TEXT[L10].dropoff, ...(b.option.dap ? TEXT[L10].dap : {}) } : TEXT[L10]; const rtl = L10 === 'ar';
  const no = invoiceNo(b); const op = config.operator; const o = b.option; const s = b.shipment;
  const doc = new PDF({ title: `Kinan Ship invoice ${no}`, author: op.tradingName || 'Kinan', arabicTypeface: rtl });
  const M = 44; const W = doc.w;

  // Layout is written from the reading start (x = distance from the start margin); Arabic mirrors it.
  const flip = { left: 'right', right: 'left', center: 'center' };
  const X = (x) => (rtl ? W - x : x);
  const text = (str, x, y, opts = {}) => doc.text(str, X(x), y, { ...opts, align: rtl ? flip[opts.align || 'left'] : opts.align || 'left' });
  const box = (x, y, w, h, opts) => doc.rect(rtl ? W - x - w : x, y, w, h, opts);
  const img = (buf, x, y, w, h) => doc.image(buf, rtl ? W - x - w : x, y, w, h);
  const S = M; const E = W - M; // start and end of the text area (in reading order)
  let y;

  const header = (first) => {
    img(logo(), S, 34, 44, 44);
    text('KINAN SHIP', S + 54, 58, { size: 19, bold: true, color: NAVY });
    text(T.tagline, S + 54, 73, { size: 8.5, color: MUTED });
    text(T.title, E, 62, { size: 20, bold: true, color: INK, align: 'right' });
    if (!first) { text(no, E, 84, { size: 9, color: MUTED, align: 'right' }); return 106; }
    let yy = 100;
    if (op.vatNumber) { text(`VAT ${op.vatNumber}`, S, yy, { size: 8.5, color: MUTED }); yy += 12; }
    text(op.name, S, yy, { size: 8.5, bold: true }); yy += 12;
    for (const ln of doc.wrap(op.address || '', 230, 8)) { text(ln, S, yy, { size: 8, color: MUTED }); yy += 11; }
    const meta = [[T.no, no], [T.date, day(b.payment.paid_at)], [T.booking, b.ref], [T.booked, day(b.created_at)]];
    meta.forEach(([k, v], i) => {
      const my = 100 + i * 15;
      text(k, E - 210, my, { size: 8.5, color: MUTED });
      text(v, E, my, { size: 9, bold: true, align: 'right' });
    });
    return Math.max(yy, 100 + meta.length * 15) + 12;
  };
  y = header(true);

  // Payment / demo banner
  const demo = b.payment.provider === 'demo' || b.payment.mode === 'demo' || b.demo;
  const refunded = ['refunding', 'refunded'].includes(b.status);
  const paidDay = day(b.payment.paid_at);
  const [msg, bg, fg] = demo ? [T.demo, '#fff4e0', '#9a6400']
    : refunded ? [b.status === 'refunded' ? T.refunded(paidDay) : T.refunding(paidDay), '#fdecec', '#a12b2b']
      : [T.paid(paidDay, b.payment.mode === 'test'), '#e8f5ee', '#1f7a4d'];
  box(S, y, E - S, 26, { fill: bg, radius: 6 });
  text(msg, S + 12, y + 17, { size: 9.5, bold: true, color: fg });
  y += 40;

  // Sender / receiver
  const party = (x, label, p) => {
    text(label, x, y, { size: 9, bold: true, color: NAVY });
    let yy = y + 15;
    const rows = [p.name, p.company, p.line1, p.line2, [p.postal_code, p.city].filter(Boolean).join(' '), countryName(p.country, L10), p.phone, p.email];
    for (const r of rows.filter(Boolean)) for (const ln of doc.wrap(r, 240, 9)) { text(ln, x, yy, { size: 9 }); yy += 12.5; }
    return yy;
  };
  y = Math.max(party(S, T.sender, b.sender), party(S + 263, T.receiver, b.receiver)) + 14;

  const section = (label) => {
    box(S, y, E - S, 22, { fill: SOFT, radius: 5 });
    text(label, S + 10, y + 15, { size: 9, bold: true, color: NAVY });
    y += 32;
  };
  const VX = S + 170; // value column
  const row = (label, value) => {
    text(label, S + 10, y, { size: 8.5, color: MUTED });
    const lines = doc.wrap(value, E - VX, 9);
    lines.forEach((ln, i) => text(ln, VX, y + i * 12, { size: 9 }));
    y += Math.max(1, lines.length) * 12 + 4;
  };

  // Shipment
  section(T.shipment);
  const place = (p) => `${p.city}${rtl ? '، ' : ', '}${countryName(p.country, L10)}`;
  row(T.route, `${place(b.sender)}  ${T.to}  ${place(b.receiver)}`);
  row(T.carrier, `${carrierName(o.carrier)} · ${service(o.carrier, o.service)}`);
  row(T.time, T.days(o.days_min, o.days_max));
  row(T.terms, T.termsV);
  row(T.weight, `${s.chargeable_kg} ${T.kg}`);
  if (b.tracking && b.tracking.numbers && b.tracking.numbers.length) row(T.tracking, `${carrierName(b.tracking.carrier)}: ${b.tracking.numbers.join(', ')}`);
  y += 6;

  // Parcels
  const cW = S + 190; const cD = S + 360;
  text(T.parcel, S + 10, y, { size: 8.5, bold: true, color: MUTED });
  text(T.pWeight, cW, y, { size: 8.5, bold: true, color: MUTED, align: 'right' });
  text(T.pSize, cD, y, { size: 8.5, bold: true, color: MUTED, align: 'right' });
  y += 6; doc.line(M, y, W - M, y, { color: LINE, width: 0.6 }); y += 12;
  s.parcels.forEach((p, i) => {
    if (y > doc.h - 260) { doc.addPage(); y = header(false); }
    text(String(i + 1), S + 10, y, { size: 9 });
    text(`${p.weight_kg} ${T.kg}`, cW, y, { size: 9, align: 'right' });
    text(`${p.length_cm} × ${p.width_cm} × ${p.height_cm} ${T.cm}`, cD, y, { size: 9, align: 'right' });
    y += 14;
  });
  y += 4;

  const g = s.goods || {};
  if (g.description) row(T.goods, g.description);
  if (g.value) row(T.goodsValue, [eur(Math.round(g.value * 100)), g.items ? T.kinds(g.items) : null].filter(Boolean).join(' · '));
  y += 8;

  // Charges
  if (y > doc.h - 250) { doc.addPage(); y = header(false); }
  section(T.charges);
  const duty = Number(o.duty_minor) || 0; const tax = Number(o.tax_minor) || 0; const dt = Number(o.duties_taxes_minor) || 0;
  const clearance = Math.max(0, dt - duty - tax);
  const rows = [[T.shipping, o.shipping_minor]];
  if (dt > 0) {
    if (duty) rows.push([T.duty, duty]);
    if (tax) rows.push([T.tax, tax]);
    if (clearance) rows.push([T.clearance, clearance]);
    if (!duty && !tax && !clearance) rows.push([T.dutiesTaxes, dt]);
  }
  for (const [label, m] of rows) {
    text(label, S + 10, y, { size: 9.5 });
    text(eur(m), E - 10, y, { size: 9.5, align: 'right' });
    y += 16;
  }
  doc.line(M, y - 6, W - M, y - 6, { color: LINE, width: 0.8 }); y += 8;
  const stamp = stampAllowed(b);
  const stampY = y - 4;
  if (stamp) img(require('../services/ops').stampImage('company'), S + 6, stampY, 92, 92);
  const TX = S + 270;
  text(T.total, TX, y, { size: 11, bold: true });
  text(eur(b.price_minor), E - 10, y, { size: 13, bold: true, color: NAVY, align: 'right' });
  y += 20;
  if (refunded) {
    text(T.refundedRow, TX, y, { size: 9.5, color: '#a12b2b' });
    text(`−${eur(b.price_minor)}`, E - 10, y, { size: 9.5, color: '#a12b2b', align: 'right' });
    y += 16;
  }
  if (o.duties_estimated && dt > 0) {
    for (const ln of doc.wrap(T.estimated, E - TX, 7.5)) { text(ln, TX, y, { size: 7.5, color: MUTED }); y += 10; }
  }
  if (stamp) y = Math.max(y, stampY + 96);
  y += 12;

  // Footer (the company's legal line stays in English: it is the registered name and office)
  const legal = doc.wrap(companyFooter(), W - 2 * M, 7.5);
  if (y + 60 + legal.length * 10 > doc.h - 20) { doc.addPage(); y = header(false); }
  const fy = Math.max(y + 20, doc.h - 58 - legal.length * 10);
  doc.line(M, fy - 14, W - M, fy - 14, { color: LINE, width: 0.6 });
  text(T.thanks, S, fy, { size: 9.5, bold: true, color: NAVY });
  text(T.questions(op.email || 'support@kinan.shop', b.ref), S, fy + 14, { size: 8, color: MUTED });
  legal.forEach((t, i) => doc.text(t, M, fy + 28 + i * 10, { size: 7.5, color: MUTED }));
  return { name: `${T.file}-${no}${rtl ? '-ar' : ''}.pdf`, body: doc.toBuffer(), number: no, lang: L10 };
}

module.exports = { invoicePdf, invoiceNo, invoiceReady, stampAllowed, LANGS };
