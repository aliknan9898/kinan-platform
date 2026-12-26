// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Shipping terms of ONE Kinan Ship offer: the Incoterm, who pays duties and taxes, and what the price covers.
 *
 * Terms belong to the exact service, account and route, never to the carrier's name. A provider states them on its row as
 * `terms: { incoterm, evidence: { source, field, value } }`; without an Incoterm AND evidence the terms are unconfirmed.
 * `resolve()` turns that into the snapshot stored with the quote and copied unchanged into the booking.
 *
 *   DDP  the carrier's answer (or an approved account arrangement for this route) shows duties and taxes billed to Kinan
 *   DAP  duties, taxes and destination charges are not in the price (DDU is its former name)
 *   EXW  the customer arranges and pays for the services listed in `excluded`
 *   null unconfirmed: shown to the customer, but it cannot be booked
 *
 * On a route without a customs border nothing is due on import: `basis: 'no_customs'`. The API keeps answering "DDP" there
 * (nothing to pay on delivery), but the customer reads that there are no customs charges, not that duties were prepaid.
 * Door to door is a separate attribute of the offer (`door_to_door`); only EXW excludes it.
 */
const { customsExpected } = require('./ddp');

const NONE = { incoterm: null, evidence: null };
const KNOWN = { DDP: 'DDP', DAP: 'DAP', DDU: 'DAP', EXW: 'EXW' };
const PAYER = { DDP: 'kinan', DAP: 'receiver', EXW: 'customer' };

/** A provider's own Incoterm for one rate. Anything missing or outside DDP / DAP / DDU / EXW stays unconfirmed. */
function stated(value, source, field) {
  const raw = String(value ?? '').trim().toUpperCase().slice(0, 20);
  return { incoterm: KNOWN[raw] || null, evidence: raw ? { source, field, value: raw } : null };
}

/** The snapshot for one offer. `row` is a provider row; `collection` is confirmed | dropoff | unconfirmed. */
function resolve(row, shipment, { collection = 'unconfirmed', id = null, at = Date.now() } = {}) {
  const from = shipment.from.country; const to = shipment.to.country;
  const given = row.terms || NONE;
  const proven = given.incoterm && KNOWN[given.incoterm] === given.incoterm && given.evidence?.source ? given.incoterm : null;
  const customs = customsExpected(from, to);
  const incoterm = proven === 'EXW' ? 'EXW' : customs ? proven : 'DDP';
  const basis = incoterm === 'EXW' || customs ? (proven ? given.basis || 'provider' : null) : 'no_customs';
  const pickup = collection === 'confirmed' ? ['collection'] : [];
  const noPickup = collection === 'confirmed' ? [] : ['collection'];
  const charges = ['duty', 'tax', 'customs_clearance'];
  const [included, excluded] = basis === 'no_customs' ? [['shipping', ...pickup], noPickup]
    : incoterm === 'DDP' ? [['shipping', ...pickup, ...charges], noPickup]
      : incoterm === 'DAP' ? [['shipping', ...pickup], [...noPickup, ...charges, 'destination_charges']]
        : incoterm === 'EXW' ? [['shipping'], given.excluded?.length ? [...given.excluded] : ['collection', 'export_clearance', ...charges, 'destination_charges']]
          : [['shipping', ...pickup], noPickup];
  return {
    status: incoterm ? 'confirmed' : 'unconfirmed', incoterm, basis, duties_payer: basis === 'no_customs' ? 'none' : PAYER[incoterm] || 'unknown',
    included, excluded, evidence: basis === 'no_customs' ? { source: 'route', field: 'customs_border', value: `${from}-${to}` } : given.evidence || null,
    route: { from: { ...shipment.from }, to: { ...shipment.to } }, provider: row.provider || null, service_id: id, carrier: row.carrier, service: row.service, quoted_at: at
  };
}

/** The terms of a stored offer. Bookings made before terms were recorded keep what they were sold as. */
function of(option) {
  if (option.terms) return option.terms;
  const incoterm = option.dap ? 'DAP' : 'DDP';
  return { status: 'confirmed', incoterm, basis: 'legacy', duties_payer: PAYER[incoterm], included: [], excluded: [], evidence: null };
}
const bookable = (option) => Boolean(option.terms && option.terms.status === 'confirmed' && !option.reference_price);
const same = (a, b) => a.status === b.status && a.incoterm === b.incoterm && a.duties_payer === b.duties_payer;

// ------------------------------------------------------------------ words (the page translates the English ones: i18n-ship.js)
const TEXT = {
  DDP: { en: ['DDP – Duties and taxes prepaid', 'Import duty, tax and customs clearance are included in the price. The receiver does not pay them on delivery.'],
    ar: ['DDP – الرسوم والضرائب مدفوعة مسبقًا', 'السعر يشمل الرسوم الجمركية والضريبة والتخليص الجمركي، ولا يدفعها المستلم عند الاستلام.'] },
  DAP: { en: ['DAP – Import charges may be payable on delivery', 'Import duty, tax, customs clearance and destination charges are not included in the price. The receiver may have to pay them before or on delivery.'],
    ar: ['DAP – قد تُدفع رسوم الاستيراد عند الاستلام', 'السعر لا يشمل الرسوم الجمركية والضريبة والتخليص الجمركي ورسوم بلد الوصول. قد يدفعها المستلم قبل الاستلام أو عنده.'] },
  EXW: { en: ['EXW – Additional logistics arrangements required', 'The price does not include the services listed as not included. You must arrange and pay for them yourself.'],
    ar: ['EXW – يلزم ترتيب خدمات شحن إضافية', 'السعر لا يشمل الخدمات المذكورة ضمن غير المشمول. عليك ترتيبها ودفع تكلفتها بنفسك.'] },
  NO_CUSTOMS: { en: ['No customs charges on this route', 'This route has no customs border: no import duty or import tax is due on delivery.'],
    ar: ['لا رسوم جمركية على هذا المسار', 'لا حدود جمركية على هذا المسار: لا رسوم استيراد ولا ضريبة استيراد عند الاستلام.'] },
  UNCONFIRMED: { en: ['Shipping terms unconfirmed', 'The carrier has not confirmed who pays import duty and tax for this service. It cannot be booked until the terms are verified.'],
    ar: ['شروط الشحن غير مؤكدة', 'لم تؤكد شركة الشحن من يدفع الرسوم الجمركية والضريبة لهذه الخدمة. لا يمكن حجزها قبل التحقق من الشروط.'] }
};
const PARTS = {
  shipping: ['Shipping', 'الشحن'], collection: ['Collection from the sender', 'الاستلام من المرسل'], export_clearance: ['Export clearance', 'تخليص التصدير'], main_carriage: ['Main transport', 'النقل الرئيسي'],
  duty: ['Import duty', 'الرسوم الجمركية'], tax: ['Import tax', 'ضريبة الاستيراد'], customs_clearance: ['Import customs clearance', 'التخليص الجمركي للاستيراد'],
  destination_charges: ['Destination charges', 'رسوم بلد الوصول'], delivery: ['Delivery to the receiver', 'التوصيل إلى المستلم']
};
const key = (t) => (t.basis === 'no_customs' ? 'NO_CUSTOMS' : t.incoterm || 'UNCONFIRMED');
const label = (t, lang = 'en') => TEXT[key(t)][lang === 'ar' ? 'ar' : 'en'][0];
const note = (t, lang = 'en') => TEXT[key(t)][lang === 'ar' ? 'ar' : 'en'][1];
const partNames = (codes, lang = 'en') => (codes || []).map((c) => PARTS[c]?.[lang === 'ar' ? 1 : 0] || c);
/** One paragraph for emails, the payment page and the invoice: the label, the explanation and, for EXW, what is left out. */
function line(t, lang = 'en') {
  const left = t.incoterm === 'EXW' ? ` ${lang === 'ar' ? 'غير مشمول' : 'Not included'}: ${partNames(t.excluded, lang).join(lang === 'ar' ? '، ' : ', ')}.` : '';
  return `${label(t, lang)}. ${note(t, lang)}${left}`;
}
/** What customers may see: no evidence (staff only) and no postcodes (the booking link can be shared). */
function publicView(t) {
  const { evidence, route, ...rest } = t; const place = (p) => ({ country: p.country, city: p.city });
  return { ...rest, ...(route ? { route: { from: place(route.from), to: place(route.to) } } : {}), label: label(t), note: note(t), included_labels: partNames(t.included), excluded_labels: partNames(t.excluded) };
}

module.exports = { NONE, stated, resolve, of, bookable, same, label, note, line, publicView, TEXT, PARTS };
