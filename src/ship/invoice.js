// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship invoice as a PDF (English with Arabic labels).
 *
 * Contents: invoice and booking numbers, dates, payment, sender and receiver, route, carrier and service,
 * delivery time, parcels (weight and size), the goods declared for customs, tracking numbers once booked,
 * the charges (shipping, import duty, import tax, clearance) and the total, refunds, and the company's
 * legal details. The company stamp is printed only for the registered company (same rule as shop invoices)
 * and only on a booking that was paid with real money; a demo payment is marked as such and is never stamped.
 *
 * Available once a booking has been paid (`payment.paid_at`). Nothing here charges or changes the booking.
 */
const fs = require('fs');
const path = require('path');
const { config, companyFooter } = require('../config');
const { PDF } = require('../pdf');
const { httpError } = require('../auth');

const INK = '#172923'; const MUTED = '#55655e'; const NAVY = '#10264d'; const SOFT = '#e7ecf5'; const LINE = '#e3e9e4';
const day = (t) => new Date(t).toISOString().slice(0, 10);
const eur = (minor) => (Math.round(Number(minor) || 0) / 100).toLocaleString('en-US', { style: 'currency', currency: 'EUR' });

let LOGO;
const logo = () => LOGO || (LOGO = fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'ship-logo.jpg')));

/** Invoice number shown to the customer: KSI-<year paid>-<booking ref without KS>. */
const invoiceNo = (b) => `KSI-${new Date(b.payment.paid_at).getUTCFullYear()}-${String(b.ref).replace(/^KS/, '')}`;

const countryName = (code) => {
  const row = require('./quotes').shipCountries().find(([c]) => c === code);
  return row ? row[1] : code;
};

/** May an invoice be issued for this booking? Only once it was paid. */
const invoiceReady = (b) => Boolean(b && b.payment && b.payment.paid_at);

/** True when the stamp may go on this invoice: registered company, and a real (Stripe) payment. */
function stampAllowed(b) {
  const ops = require('../services/ops');
  return ops.approvedStampIssuer() && b.payment.provider === 'stripe' && b.payment.mode !== 'demo' && !b.demo;
}

function invoicePdf(b) {
  if (!invoiceReady(b)) throw httpError(409, 'The invoice is available once the booking is paid');
  const no = invoiceNo(b); const op = config.operator; const o = b.option; const s = b.shipment;
  const doc = new PDF({ title: `Kinan Ship invoice ${no}`, author: op.tradingName || 'Kinan', arabicTypeface: true });
  const L = 44; const R = doc.w - 44; let y;
  const ar = (str, x, yy, opts = {}) => doc.text(str, x, yy, { size: 8.5, color: MUTED, align: 'right', ...opts });

  const header = (first) => {
    doc.image(logo(), L, 34, 44, 44);
    doc.text('KINAN SHIP', L + 54, 58, { size: 19, bold: true, color: NAVY });
    doc.text('Door to door · Delivered Duty Paid (DDP)', L + 54, 73, { size: 8.5, color: MUTED });
    doc.text('INVOICE', R, 56, { size: 20, bold: true, color: INK, align: 'right' });
    ar('فاتورة', R, 72, { size: 10, bold: true, color: NAVY });
    if (!first) { doc.text(no, R, 88, { size: 9, color: MUTED, align: 'right' }); return 110; }
    let yy = 100;
    if (op.vatNumber) { doc.text(`VAT ${op.vatNumber}`, L, yy, { size: 8.5, color: MUTED }); yy += 12; }
    doc.text(op.name, L, yy, { size: 8.5, bold: true }); yy += 12;
    for (const ln of doc.wrap(op.address || '', 230, 8)) { doc.text(ln, L, yy, { size: 8, color: MUTED }); yy += 11; }
    const meta = [
      ['Invoice no.', 'رقم الفاتورة', no],
      ['Invoice date', 'تاريخ الفاتورة', day(b.payment.paid_at)],
      ['Booking', 'رقم الحجز', b.ref],
      ['Booked on', 'تاريخ الحجز', day(b.created_at)]
    ];
    meta.forEach(([en, a, v], i) => {
      const my = 100 + i * 15;
      doc.text(en, R - 250, my, { size: 8.5, color: MUTED });
      ar(a, R - 120, my, { size: 8 });
      doc.text(v, R, my, { size: 9, bold: true, align: 'right' });
    });
    return Math.max(yy, 100 + meta.length * 15) + 12;
  };
  y = header(true);

  // Payment / demo banner
  const demo = b.payment.provider === 'demo' || b.payment.mode === 'demo' || b.demo;
  const refunded = ['refunding', 'refunded'].includes(b.status);
  const banner = demo
    ? ['DEMO — no money was received. Not a tax invoice.', 'نسخة تجريبية — لم يُستلم أي مبلغ', '#fff4e0', '#9a6400']
    : refunded
      ? [`Paid ${day(b.payment.paid_at)} by card · ${b.status === 'refunded' ? 'REFUNDED in full' : 'refund in progress'}`, b.status === 'refunded' ? 'تم استرداد المبلغ كاملاً' : 'الاسترداد قيد التنفيذ', '#fdecec', '#a12b2b']
      : [`PAID ${day(b.payment.paid_at)} by card${b.payment.mode === 'test' ? ' (test mode)' : ''}`, 'مدفوعة', '#e8f5ee', '#1f7a4d'];
  doc.rect(L, y, R - L, 26, { fill: banner[2], radius: 6 });
  doc.text(banner[0], L + 12, y + 17, { size: 9.5, bold: true, color: banner[3] });
  ar(banner[1], R - 12, y + 17, { size: 9.5, bold: true, color: banner[3] });
  y += 40;

  // Sender / receiver
  const party = (x, en, a, p) => {
    doc.text(en, x, y, { size: 9, bold: true, color: NAVY });
    ar(a, x + 240, y, { size: 9, bold: true, color: NAVY });
    let yy = y + 15;
    const rows = [p.name, p.company, p.line1, p.line2, [p.postal_code, p.city].filter(Boolean).join(' '), countryName(p.country), p.phone, p.email];
    for (const r of rows.filter(Boolean)) for (const ln of doc.wrap(r, 240, 9)) { doc.text(ln, x, yy, { size: 9 }); yy += 12.5; }
    return yy;
  };
  const yS = party(L, 'SENDER', 'المرسل', b.sender);
  const yR = party(L + 263, 'RECEIVER', 'المستلم', b.receiver);
  y = Math.max(yS, yR) + 14;

  // Shipment details
  const section = (en, a) => {
    doc.rect(L, y, R - L, 22, { fill: SOFT, radius: 5 });
    doc.text(en, L + 10, y + 15, { size: 9, bold: true, color: NAVY });
    ar(a, R - 10, y + 15, { size: 9, bold: true, color: NAVY });
    y += 32;
  };
  section('SHIPMENT', 'تفاصيل الشحنة');
  const kv = [
    ['Route', 'المسار', `${b.sender.city}, ${countryName(b.sender.country)}  to  ${b.receiver.city}, ${countryName(b.receiver.country)}`],
    ['Carrier and service', 'شركة الشحن والخدمة', `${o.carrier} · ${o.service}`],
    ['Delivery time', 'مدة التوصيل', o.days_min === o.days_max ? `${o.days_max} working days` : `${o.days_min}–${o.days_max} working days`],
    ['Terms', 'شروط التسليم', 'DDP, door to door — the receiver pays nothing on delivery'],
    ['Chargeable weight', 'الوزن المحتسب', `${s.chargeable_kg} kg`]
  ];
  if (b.tracking && b.tracking.numbers && b.tracking.numbers.length) kv.push(['Tracking', 'رقم التتبع', `${b.tracking.carrier}: ${b.tracking.numbers.join(', ')}`]);
  for (const [en, a, v] of kv) {
    doc.text(en, L + 10, y, { size: 8.5, color: MUTED });
    ar(a, L + 205, y, { size: 8 });
    const lines = doc.wrap(v, R - L - 230, 9);
    lines.forEach((ln, i) => doc.text(ln, L + 220, y + i * 12, { size: 9 }));
    y += Math.max(1, lines.length) * 12 + 4;
  }
  y += 6;

  // Parcels
  const cW = L + 190; const cD = L + 330;
  doc.text('Parcel', L + 10, y, { size: 8.5, bold: true, color: MUTED });
  doc.text('Weight', cW, y, { size: 8.5, bold: true, color: MUTED, align: 'right' });
  doc.text('Size (L × W × H)', cD, y, { size: 8.5, bold: true, color: MUTED, align: 'right' });
  y += 6; doc.line(L, y, R, y, { color: LINE, width: 0.6 }); y += 12;
  s.parcels.forEach((p, i) => {
    if (y > doc.h - 260) { doc.addPage(); y = header(false); }
    doc.text(`${i + 1}`, L + 10, y, { size: 9 });
    doc.text(`${p.weight_kg} kg`, cW, y, { size: 9, align: 'right' });
    doc.text(`${p.length_cm} × ${p.width_cm} × ${p.height_cm} cm`, cD, y, { size: 9, align: 'right' });
    y += 14;
  });
  y += 4;

  // Goods declared for customs
  const g = s.goods || {};
  if (g.description || g.value) {
    doc.text('Goods (customs)', L + 10, y, { size: 8.5, color: MUTED });
    ar('البضائع المصرّح بها للجمارك', L + 205, y, { size: 8 });
    const v = [g.description, g.items ? `${g.items} kind${g.items === 1 ? '' : 's'} of goods` : null, g.value ? `value ${eur(Math.round(g.value * 100))}` : null].filter(Boolean).join(' · ');
    doc.wrap(v, R - L - 230, 9).forEach((ln, i) => { doc.text(ln, L + 220, y + i * 12, { size: 9 }); y += i ? 12 : 0; });
    y += 18;
  }

  // Charges
  if (y > doc.h - 250) { doc.addPage(); y = header(false); }
  section('CHARGES', 'التكاليف');
  const duty = Number(o.duty_minor) || 0; const tax = Number(o.tax_minor) || 0; const dt = Number(o.duties_taxes_minor) || 0;
  const clearance = Math.max(0, dt - duty - tax);
  const rows = [['Door-to-door shipping', 'الشحن من الباب إلى الباب', o.shipping_minor]];
  if (dt > 0) {
    if (duty) rows.push(['Import duty (prepaid, DDP)', 'الرسوم الجمركية (مدفوعة مسبقًا)', duty]);
    if (tax) rows.push(['Import VAT / tax (prepaid, DDP)', 'ضريبة الاستيراد (مدفوعة مسبقًا)', tax]);
    if (clearance) rows.push(['Customs clearance', 'التخليص الجمركي', clearance]);
    if (!duty && !tax && !clearance) rows.push(['Duties and taxes (prepaid, DDP)', 'الرسوم والضرائب', dt]);
  }
  const tx = L + 10; const ax = R - 10;
  for (const [en, a, m] of rows) {
    doc.text(en, tx, y, { size: 9.5 });
    ar(a, R - 120, y, { size: 8.5 });
    doc.text(eur(m), ax, y, { size: 9.5, align: 'right' });
    y += 16;
  }
  doc.line(L, y - 6, R, y - 6, { color: LINE, width: 0.8 }); y += 8;
  const stamp = stampAllowed(b);
  const stampY = y - 4;
  if (stamp) doc.image(require('../services/ops').stampImage('company'), L + 6, stampY, 92, 92);
  const totalX = L + 270;
  doc.text('Total paid (EUR)', totalX, y, { size: 11, bold: true });
  doc.text(eur(b.price_minor), ax, y, { size: 13, bold: true, color: NAVY, align: 'right' });
  y += 14; ar('الإجمالي المدفوع', totalX + 90, y, { size: 9, bold: true }); y += 14;
  if (refunded) {
    doc.text('Refunded', totalX, y, { size: 9.5, color: '#a12b2b' });
    doc.text(`−${eur(b.price_minor)}`, ax, y, { size: 9.5, color: '#a12b2b', align: 'right' });
    y += 16;
  }
  if (o.duties_estimated && dt > 0) {
    for (const ln of doc.wrap('Duties and taxes were calculated when booking and are paid by Kinan to the destination customs. If customs charge more, Kinan pays the difference; the receiver is never asked to pay.', R - totalX, 7.5)) { doc.text(ln, totalX, y, { size: 7.5, color: MUTED }); y += 10; }
  }
  if (stamp) y = Math.max(y, stampY + 96);
  y += 12;

  // Footer
  const legal = doc.wrap(companyFooter(), R - L, 7.5);
  if (y + 60 + legal.length * 10 > doc.h - 20) { doc.addPage(); y = header(false); }
  const fy2 = Math.max(y + 20, doc.h - 58 - legal.length * 10);
  doc.line(L, fy2 - 14, R, fy2 - 14, { color: LINE, width: 0.6 });
  doc.text('Thank you for shipping with Kinan Ship', L, fy2, { size: 9.5, bold: true, color: NAVY });
  ar('شكرًا لشحنك مع Kinan Ship', R, fy2, { size: 9.5, bold: true, color: NAVY });
  doc.text(`Questions? ${op.email || 'support@kinan.shop'} · kinan.shop/ship · booking ${b.ref}`, L, fy2 + 14, { size: 8, color: MUTED });
  legal.forEach((t, i) => doc.text(t, L, fy2 + 28 + i * 10, { size: 7.5, color: MUTED }));
  return { name: `Kinan-Ship-invoice-${no}.pdf`, body: doc.toBuffer(), number: no };
}

module.exports = { invoicePdf, invoiceNo, invoiceReady, stampAllowed };
