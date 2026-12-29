// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship bookings: quote → booking → payment → carrier booking → delivered.
 *
 * The shipping terms of the chosen offer (./terms.js) are copied with it from the quote and never recalculated: checkout, payment
 * page, emails, invoice, Admin and the carrier booking read that copy. Unconfirmed terms cannot be booked, and when the carrier
 * no longer offers the confirmed terms, nothing is bought and the booking goes to `attention`.
 *
 *   1. Quote lock    /api/ship/quotes stores what it showed for 30 minutes (ship_quotes). A booking names a quote and one of
 *                    its offers, so the customer pays exactly the price shown; nothing in the request can change it.
 *   2. Booking       sender and receiver (name, phone, email, street, postcode), terms and no-prohibited-goods confirmed.
 *                    Status pending_payment. The customer follows it with the reference + a secret link token (only its
 *                    SHA-256 is stored).
 *   3. Payment       Stripe Checkout in EUR (metadata ship_booking_id). Confirmed by the payment webhook, or when the customer
 *                    returns (the session is read from Stripe). Amount and currency must match exactly; money for a booking
 *                    that was cancelled or does not match is refunded automatically. Without Stripe keys: a demo payment.
 *   4. Carrier       staff book the carrier from Admin → Kinan Ship: automatically through EasyPost (only with
 *                    EASYPOST_LABELS=1 and only if the carrier's price has not risen more than 10% over the quote), or by
 *                    entering the tracking number of a booking made by hand (DHL, Aramex …). Nothing is bought automatically.
 *   5. Cancel        before the carrier is booked: unpaid → cancelled; paid → refunded in full (once, Stripe idempotency key).
 *
 * Example (demo) prices can never be paid with live Stripe keys. Every money step is written and flushed before it is
 * acknowledged. Personal data is kept for the booking only and never returned to anyone but the token holder and admins.
 */
const crypto = require('crypto');
const db = require('../db');
const { httpError } = require('../auth');
const { config } = require('../config');
const stripe = require('../payments/stripe');
const terms = require('./terms');

const QUOTE_TTL_MS = 30 * 60e3;
const PRICE_RISE_LIMIT = 0.10; // auto-booking stops when the carrier now asks more than the quoted cost + 10%
const STATUS = {
  pending_payment: 'Waiting for payment', paid: 'Paid — booking the carrier', booked: 'Booked — the carrier will collect the parcel',
  delivered: 'Delivered', cancelled: 'Cancelled', refunding: 'Refund in progress', refunded: 'Refunded', attention: 'Our team is checking this booking'
};
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const now = () => Date.now();
const flush = async () => { if (typeof db.flush === 'function') await db.flush(); };

// ------------------------------------------------------------------ quotes
/** Keep a comparison so a booking can only pay what was shown. Returns { quote_id, expires_at }. */
function saveQuote(shipment, internal, { stored_parcel_id = null } = {}) {
  const t = now();
  for (const q of db.ship_quotes.all((x) => x.expires_at < t)) db.ship_quotes.remove(q.id);
  const q = db.ship_quotes.insert({ shipment, demo: Boolean(internal.demo), customs_expected: internal.customs_expected, options: internal.options, ...(stored_parcel_id ? { stored_parcel_id, references: storedShip().references(stored_parcel_id) } : {}), expires_at: t + QUOTE_TTL_MS });
  return { quote_id: q.id, expires_at: q.expires_at };
}

// ------------------------------------------------------------------ validation
const PHONE = /^\+?[0-9][0-9 ()-]{5,19}$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
function party(raw, key, place, errors, { emailRequired }) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {
    name: text(r.name, 80), company: text(r.company, 80) || null, phone: text(r.phone, 24), email: text(r.email, 200).toLowerCase() || null,
    line1: text(r.line1, 120), line2: text(r.line2, 120) || null, city: place.city, postal_code: text(r.postal_code, 16) || place.postal_code || '', country: place.country
  };
  if (out.name.length < 2) errors[`${key}.name`] = 'Enter the full name';
  if (!PHONE.test(out.phone)) errors[`${key}.phone`] = 'Enter a phone number with the country code';
  if ((emailRequired || out.email) && !EMAIL.test(out.email || '')) errors[`${key}.email`] = 'Enter a valid email address';
  if (out.line1.length < 3) errors[`${key}.line1`] = 'Enter the street and house number';
  if (place.postal_code && out.postal_code.replace(/\s/g, '').toUpperCase() !== place.postal_code.replace(/\s/g, '').toUpperCase()) errors[`${key}.postal_code`] = 'The postcode must be the one used for the prices';
  return out;
}

// ------------------------------------------------------------------ views
/** Bookings made before `door_to_door` was recorded were all collected unless handed in. */
const doorToDoor = (o) => o.door_to_door ?? !o.dropoff;
const statusLabel = (s) => STATUS[s] || s;
const person = ({ name, phone, email, line1, line2, city, postal_code, country }) => ({ name, phone, email, line1, line2, city, postal_code, country });
/** `user`: the signed-in person. Names and addresses go only to the account that booked, never to whoever holds the link. */
function customerView(b, user = null) {
  const couriers = require('../services/carriers/catalog');
  return {
    ref: b.ref, status: b.status, from_storage: Boolean(b.stored_parcel_id), status_label: b.stored_parcel_id && b.status === 'booked' ? 'Booked — our warehouse hands the parcel to the carrier' : b.status === 'booked' && b.option.dropoff ? 'Booked — hand the parcel in at the post office' : b.status === 'booked' && !doorToDoor(b.option) ? 'Booked' : statusLabel(b.status), demo: b.demo, created_at: b.created_at,
    carrier: b.option.carrier, service: b.option.service, days_min: b.option.days_min, days_max: b.option.days_max,
    incoterm: terms.of(b.option).incoterm, terms: terms.publicView(terms.of(b.option)), dap: Boolean(b.option.dap), door_to_door: doorToDoor(b.option), dropoff: Boolean(b.option.dropoff), currency: 'EUR',
    ...(user && b.user_id && user.id === b.user_id ? { ...(b.stored_parcel_id ? {} : { sender: person(b.sender) }), receiver: person(b.receiver) } : {}), parcels: b.shipment.parcels, goods: b.shipment.goods, work_orders: (b.maltapost?.work_orders || []).filter(Boolean),
    shipping_minor: b.option.shipping_minor, duties_taxes_minor: b.option.duties_taxes_minor, price_minor: b.price_minor,
    from: { city: b.sender.city, country: b.sender.country }, to: { city: b.receiver.city, country: b.receiver.country },
    pay_url: b.status === 'pending_payment' ? b.payment.url || null : null, demo_payment: b.status === 'pending_payment' && b.payment.provider === 'demo',
    tracking: b.tracking ? { carrier: b.tracking.carrier, numbers: b.tracking.numbers, url: couriers.trackingUrl(couriers.CARRIERS.find((c) => c.name === b.tracking.carrier)?.key || b.tracking.carrier, b.tracking.numbers[0]) } : null,
    label_available: !b.stored_parcel_id && Boolean((b.label_urls && b.label_urls.length) || (b.label_docs && b.label_docs.length)),
    invoice_available: Boolean(b.payment && b.payment.paid_at),
    pickup: b.pickup ? { confirmation: b.pickup.confirmation } : null,
    track: tracking().publicTrack(b), cancel_requested: Boolean(b.cancel_requested_at)
  };
}
const adminView = (b) => ({ ...b, token_hash: undefined, invoice_available: Boolean(b.payment && b.payment.paid_at) });

function byRef(ref, token) {
  const r = String(ref || '').toUpperCase();
  const b = /^KS[A-Z0-9]{8}$/.test(r) ? db.ship_bookings.find((x) => x.ref === r) : null;
  const given = Buffer.from(sha(token || ''), 'hex');
  // Same answer for a wrong reference and a wrong token: the link cannot be guessed one part at a time.
  if (!b || !crypto.timingSafeEqual(given, Buffer.from(b.token_hash, 'hex'))) throw httpError(404, 'Booking not found');
  return b;
}

const tracking = () => require('./tracking');
const health = require('./health');
/** Parcels kept in our warehouses: reserved, freed and announced as the booking moves. */
const storedShip = () => require('../services/storedShip');
function event(b, status, note = null, by = null) { return [...(b.events || []), { at: now(), status, ...(note ? { note } : {}), ...(by ? { by } : {}) }]; }
function move(id, from, to, patch = {}, note = null, by = null) {
  let moved = null;
  db.ship_bookings.update(id, (b) => {
    if (!from.includes(b.status)) return b;
    moved = { ...b, ...patch, status: to, events: event(b, to, note, by) };
    return moved;
  });
  if (moved) {
    storedShip().follow(moved);
    try { require('../notify').shipBooking(moved); } catch (e) { console.warn('[ship] notification', e.message); }
  }
  return moved;
}
const notifyStaff = (msg) => {
  try { require('../push').telegram(`🚚 Kinan Ship\n${msg}`); } catch { /* best effort */ }
  try { require('../services/adminNotifications').notify({ type: 'order', priority: 'warning', title: 'Kinan Ship booking', message: msg, action_url: '/admin#section/kinan-ship', ar: { title: 'حجز Kinan Ship' } }); } catch { /* best effort */ }
};

// ------------------------------------------------------------------ 2. booking
/** Who hands the parcel over, for the booking email. Separate from the Incoterm. */
const HANDOVER = {
  en: (o, kept) => (kept ? 'Our warehouse hands the parcel to the carrier.' : o.dropoff ? 'You hand the parcel in at the post office.' : doorToDoor(o) ? 'Door to door: collected from the sender, delivered to the receiver.' : 'Collection from the sender is not confirmed for this service. We tell you how to hand over the parcel.'),
  ar: (o, kept) => (kept ? 'يسلّم مستودعنا الطرد لشركة الشحن.' : o.dropoff ? 'تسلّم الطرد في مكتب البريد.' : doorToDoor(o) ? 'من الباب إلى الباب: الاستلام من المرسل والتسليم للمستلم.' : 'الاستلام من المرسل غير مؤكد لهذه الخدمة. سنخبرك كيف تسلّم الطرد.')
};
async function create(body, user = null) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const quote = () => (typeof b.quote_id === 'string' && /^shq_[\w-]{1,60}$/.test(b.quote_id) ? db.ship_quotes.get(b.quote_id) : null);
  const kept = quote()?.stored_parcel_id || null;
  // A parcel from our storage: the warehouse is the sender, whatever the request says
  const fromStorage = kept ? await storedShip().senderFor(quote(), user, b.sender) : null;
  const q = quote(); // read again after the wait: from here to the saved booking nothing else can use it
  if (!q || q.expires_at < now()) throw httpError(410, 'These prices have expired. Compare prices again.');
  const option = q.options.find((o) => o.id === b.option_id);
  if (!option) throw httpError(400, 'Choose one of the offers');
  if (!option.terms) throw httpError(410, 'These prices have expired. Compare prices again.'); // kept by an older version, without terms
  if (!terms.bookable(option)) throw httpError(409, 'Shipping terms unconfirmed. This offer cannot be booked until the terms are verified');
  // The page sends the terms the customer read; they must be the ones kept with the quote
  if (b.incoterm !== undefined && b.incoterm !== option.incoterm) throw httpError(409, 'The shipping terms are not the ones shown. Compare prices again.');
  const errors = {};
  const sender = party(fromStorage || b.sender, 'sender', q.shipment.from, errors, { emailRequired: true });
  const gaps = Object.keys(errors).filter((k) => k !== 'sender.email');
  if (fromStorage && gaps.length) { console.error('[ship] warehouse address incomplete:', gaps.join(', ')); throw httpError(409, 'The address of this warehouse is not complete yet. Write to support'); }
  const receiver = party(b.receiver, 'receiver', q.shipment.to, errors, { emailRequired: false });
  if (b.accept_terms !== true) errors.accept_terms = 'Accept the terms to book';
  if (b.no_prohibited !== true) errors.no_prohibited = 'Confirm the parcel has no prohibited or dangerous goods';
  if (option.dap && b.accept_duties !== true) errors.accept_duties = 'Confirm that the receiver may have to pay import duty and tax';
  if (option.incoterm === 'EXW' && b.accept_exw !== true) errors.accept_exw = 'Confirm that you arrange and pay for the services that are not included';
  const customs = option.customs_form ? require('./maltapostProvider').customsForm(b.customs, errors) : null;
  if (option.id.startsWith('maltapost:')) for (const [k, v] of Object.entries(require('./maltapostProvider').check(receiver))) errors[k] = errors[k] || v;
  if (Object.keys(errors).length) throw Object.assign(httpError(400, 'Check the booking details'), { details: errors });
  const live = !stripe.demoMode() && stripe.keyMode() === 'live';
  if (q.demo && live) throw httpError(409, 'Example prices cannot be booked');

  const token = crypto.randomBytes(24).toString('base64url');
  let ref; do { ref = `KS${crypto.randomBytes(5).toString('hex').toUpperCase().slice(0, 8)}`; } while (db.ship_bookings.find((x) => x.ref === ref));
  let booking = db.ship_bookings.insert({
    ref, token_hash: sha(token), status: 'pending_payment', demo: q.demo, quote_id: q.id, shipment: q.shipment, option, ...(kept ? { stored_parcel_id: kept, references: q.references, customer: { name: db.users.get(user.id)?.name || '', email: sender.email } } : {}), ...(customs ? { customs } : {}), price_minor: option.price_minor, currency: 'EUR',
    sender, receiver, lang: ['ar', 'en'].includes(b.lang) ? b.lang : (user && ['ar', 'en'].includes(user.lang) ? user.lang : null), user_id: user?.id || null, payment: { provider: stripe.demoMode() ? 'demo' : 'stripe' }, events: [{ at: now(), status: 'pending_payment' }]
  });
  if (kept) {
    try { storedShip().claim(kept, booking.id); } catch (e) { db.ship_bookings.remove(booking.id); throw e; }
  }
  db.ship_quotes.remove(q.id); // one booking per comparison
  await flush();
  if (!stripe.demoMode()) {
    const back = `${config.publicBaseUrl}/ship?booking=${ref}#t=${token}`;
    try {
      const s = await stripe.shipCheckout({ booking, success_url: back, cancel_url: back });
      booking = db.ship_bookings.update(booking.id, (x) => ({ ...x, payment: { ...x.payment, checkout_id: s.id, url: s.url } }));
      await flush();
    } catch (e) {
      move(booking.id, ['pending_payment'], 'cancelled', {}, `payment page failed: ${String(e.message).slice(0, 120)}`);
      await flush();
      throw httpError(502, 'The payment page could not be opened. Nothing was charged. Try again.');
    }
  }
  const mailer = require('../mailer');
  mailer.send({ to: sender.email, key: `ks:${booking.id}`, kind: 'order', lang: booking.lang || undefined, subject: `Kinan Ship booking ${ref}`, title: 'Your Kinan Ship booking',
    lines: [`${option.carrier} · ${option.service}`, `${sender.city} → ${receiver.city}`, HANDOVER.en(option, kept), terms.line(option.terms), 'Keep this email: the button opens your booking.'],
    button: { text: 'Open my booking', url: `${config.publicBaseUrl}/ship?booking=${ref}#t=${token}` },
    ar: { subject: `حجز Kinan Ship ${ref}`, title: 'حجزك في Kinan Ship', lines: [`${option.carrier} · ${option.service}`, `${sender.city} ← ${receiver.city}`, HANDOVER.ar(option, kept), terms.line(option.terms, 'ar'), 'احتفظ بهذه الرسالة: الزر يفتح حجزك.'], button: { text: 'افتح حجزي', url: `${config.publicBaseUrl}/ship?booking=${ref}#t=${token}` } } }).catch(() => {});
  return { ...customerView(booking, user), token };
}

// ------------------------------------------------------------------ 3. payment
/** The payment webhook (or a return from Stripe) for a ship booking. Idempotent. */
async function paid(pi) {
  const id = pi?.metadata?.ship_booking_id;
  const b = id && db.ship_bookings.get(id);
  if (!b) { console.warn('[ship] payment for unknown booking', pi?.id); return null; }
  if (b.payment.intent_id === pi.id && b.status !== 'pending_payment') return b; // already recorded
  const amountOk = pi.amount_received === b.price_minor && String(pi.currency).toLowerCase() === 'eur';
  if (b.status === 'pending_payment' && amountOk) {
    const out = move(b.id, ['pending_payment'], 'paid', { payment: { ...b.payment, intent_id: pi.id, mode: pi.livemode ? 'live' : 'test', paid_at: now() } });
    await flush();
    if (out) {
      notifyStaff(`${out.ref} paid €${(out.price_minor / 100).toFixed(2)} — ${out.option.carrier}, ${out.sender.country} → ${out.receiver.country}, ${terms.of(out.option).incoterm}. Book the carrier in Admin → Kinan Ship.`);
      sendInvoice(out);
    }
    return out || db.ship_bookings.get(b.id);
  }
  // Money we must give back: wrong amount, or the booking was cancelled / already paid another way.
  const why = !amountOk ? 'amount mismatch' : `booking was ${b.status}`;
  db.ship_bookings.update(b.id, (x) => ({ ...x, extra_payments: [...(x.extra_payments || []), { intent_id: pi.id, amount: pi.amount_received, why, at: now() }], events: event(x, x.status, `payment ${pi.id} refunded: ${why}`) }));
  await flush();
  await stripe.refundIntent(pi.id, 'duplicate');
  notifyStaff(`${b.ref}: payment ${pi.id} refunded automatically (${why})`);
  return db.ship_bookings.get(b.id);
}

/** The customer is back from Stripe: read the Checkout Session instead of waiting for the webhook. */
async function refreshPayment(b) {
  if (b.status !== 'pending_payment' || !b.payment.checkout_id || (b.payment.checked_at && now() - b.payment.checked_at < 15e3)) return b;
  db.ship_bookings.update(b.id, (x) => ({ ...x, payment: { ...x.payment, checked_at: now() } }));
  try {
    const s = await stripe.retrieveCheckout(b.payment.checkout_id);
    if (s && s.payment_status === 'paid' && s.payment_intent) {
      const pi = await stripe.retrieveIntent(typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent.id);
      if (pi && pi.status === 'succeeded') return (await paid(pi)) || b;
    }
  } catch (e) { console.warn('[ship] payment check', b.ref, e.message); }
  return db.ship_bookings.get(b.id);
}

async function view(ref, token, user = null) { return customerView(await tracking().refresh(await refreshPayment(byRef(ref, token))), user); }

/** The tracking timeline alone. */
async function history(ref, token) {
  const b = await tracking().refresh(byRef(ref, token));
  return { ref: b.ref, status: b.status, carrier: b.tracking?.carrier || null, numbers: b.tracking?.numbers || [], tracking: tracking().publicTrack(b) };
}

/** The customer asks to cancel. Unpaid: done at once. Paid but not booked with the carrier: our team cancels and refunds. */
async function requestCancel(ref, token, user = null) {
  const b = byRef(ref, token);
  if (b.status === 'pending_payment') {
    if (b.payment.checkout_id && (await refreshPayment({ ...b, payment: { ...b.payment, checked_at: 0 } })).status !== 'pending_payment') throw httpError(409, 'This booking was just paid. Ask again to cancel it.');
    move(b.id, ['pending_payment'], 'cancelled', {}, 'cancelled by the customer');
  } else if (['paid', 'attention'].includes(b.status) && !b.buying && !b.tracking) {
    if (!b.cancel_requested_at) { db.ship_bookings.update(b.id, (x) => ({ ...x, cancel_requested_at: now(), events: event(x, x.status, 'the customer asked to cancel') })); notifyStaff(`${b.ref}: the customer asked to cancel. Cancel and refund it in Admin → Kinan Ship.`); }
  } else throw httpError(409, 'The carrier is already booked. Write to support to change this shipment');
  await flush();
  return customerView(db.ship_bookings.get(b.id), user);
}

/** The carrier's tracking says every parcel arrived. */
function carrierDelivered(id, note) { return move(id, ['booked'], 'delivered', {}, note); }

/** Without Stripe keys (development / preview): mark the booking paid with a demo payment. */
async function demoPay(ref, token, user = null) {
  const b = byRef(ref, token);
  if (b.payment.provider !== 'demo' || !stripe.demoMode()) throw httpError(409, 'Pay on the payment page');
  const out = move(b.id, ['pending_payment'], 'paid', { payment: { ...b.payment, intent_id: `demo_${b.id}`, mode: 'demo', paid_at: now() } });
  await flush();
  if (out) sendInvoice(out);
  return customerView(out || db.ship_bookings.get(b.id), user);
}

/** The invoice PDF for the token holder (once paid). */
function invoice(ref, token, lang) { return require('./invoice').invoicePdf(byRef(ref, token), lang); }
/** The invoice PDF for staff. */
function adminInvoice(id, lang) { return require('./invoice').invoicePdf(need(id), lang); }

/** Payment confirmation to the sender with the invoice attached (best effort: the booking is already saved). */
function sendInvoice(b) {
  let f;
  try { f = require('./invoice').invoicePdf(b, b.lang); } catch (e) { console.warn('[ship] invoice', b.ref, e.message); return; }
  // One language: the one the customer booked in (the invoice is in the same language)
  require('../mailer').send({ to: b.sender.email, key: `ksi:${b.id}`, kind: 'order', lang: f.lang, subject: `Kinan Ship invoice ${f.number} — booking ${b.ref}`, title: 'Payment received',
    lines: [`We received €${(b.price_minor / 100).toFixed(2)} for booking ${b.ref}.`, `${b.option.carrier} · ${b.option.service}`, terms.line(terms.of(b.option)), 'Your invoice is attached (PDF). We are now booking the carrier; the label and tracking follow by email.'],
    ar: { subject: `فاتورة Kinan Ship ${f.number} — الحجز ${b.ref}`, title: 'تم استلام الدفع', lines: [`استلمنا €${(b.price_minor / 100).toFixed(2)} للحجز ${b.ref}.`, `${b.option.carrier} · ${b.option.service}`, terms.line(terms.of(b.option), 'ar'), 'الفاتورة مرفقة (PDF). نحجز الآن شركة الشحن، وتصلك البوليصة ورقم التتبع بالبريد.'] },
    attachments: [{ name: f.name, content: f.body.toString('base64') }] }).catch(() => {});
}

/** A label of a booking: { url } (EasyPost / manual link) or { pdf, name } (a DHL document stored with the booking). */
function labelOf(b, n = 0) {
  const url = (b.label_urls || [])[n];
  if (url) return { url };
  const docId = (b.label_docs || [])[n];
  const doc = docId && db.ship_docs.get(docId);
  if (!doc) throw httpError(404, 'The label is not ready yet');
  return { pdf: Buffer.from(doc.content, 'base64'), name: `Kinan-Ship-${b.ref}-${doc.kind}${n ? `-${n + 1}` : ''}.pdf` };
}
function label(ref, token, n = 0) {
  const b = byRef(ref, token);
  if (b.stored_parcel_id) throw httpError(404, 'Our warehouse prints this label'); // it shows the warehouse's address
  return labelOf(b, n);
}
function adminLabel(id, n = 0) { return labelOf(need(id), n); }
/** The carrier's commercial (customs) invoice for staff (DHL). */
function adminCustomsInvoice(id) {
  const b = need(id); const doc = b.customs_invoice_doc && db.ship_docs.get(b.customs_invoice_doc);
  if (!doc) throw httpError(404, 'No customs invoice from the carrier for this booking');
  return { pdf: Buffer.from(doc.content, 'base64'), name: `Kinan-Ship-${b.ref}-customs-invoice.pdf` };
}
const storeDoc = (b, kind, content) => db.ship_docs.insert({ booking_id: b.id, kind, content }).id;

/** Safety net (hourly): unpaid bookings of the last day whose payment page Stripe says was paid. */
async function checkUnpaid() {
  if (stripe.demoMode()) return 0;
  let n = 0;
  for (const b of db.ship_bookings.all((x) => x.status === 'pending_payment' && x.payment.checkout_id && now() - x.created_at < 24 * 3600e3)) {
    const out = await refreshPayment({ ...b, payment: { ...b.payment, checked_at: 0 } });
    if (out && out.status === 'paid') n += 1;
  }
  return n;
}

/** A booking whose payment page has ended. A late payment finds it cancelled and is refunded by paid(). */
function expire(id) { return move(id, ['pending_payment'], 'cancelled', {}, 'not paid in time'); }

// ------------------------------------------------------------------ 4. carrier booking (admin)
function list({ status } = {}) {
  return db.ship_bookings.all((b) => !status || b.status === status).sort((a, b) => b.created_at - a.created_at).slice(0, 200).map(adminView);
}

/** A carrier purchase takes at most a few minutes. A claim older than this was cut off (a restart): nobody knows if the carrier booked. */
const PURCHASE_MS = 10 * 60e3;
const interrupted = (b, at = now()) => b.status === 'paid' && Boolean(b.buying) && at - (b.buying.at || 0) > PURCHASE_MS;

const need = (id) => { const b = db.ship_bookings.get(id); if (!b) throw httpError(404, 'Booking not found'); return b; };

/** A refund was started and failed: it may still have gone through, so the parcel must not be sent as well. */
const refundTried = (b) => (b.events || []).some((e) => e.status === 'attention' && /^refund failed/.test(e.note || ''));

/**
 * A booking made with the carrier by hand (or through the carrier's own site): record its tracking number(s). Also closes a
 * booking that needs attention when the carrier did book it; staff then state its terms, because they can differ from the ones sold.
 */
async function bookManual(id, body, user) {
  const b = need(id); const checked = b.status === 'attention';
  if (checked && refundTried(b)) throw httpError(409, 'A refund was started for this booking. Finish it with “Cancel and refund”; do not send the parcel');
  if (b.status !== 'paid' && !checked) throw httpError(409, `Only a paid booking can be booked (this one is: ${statusLabel(b.status)})`);
  // The carrier is being asked right now: a second booking by hand would pay twice and lose the first label
  if (b.buying && !interrupted(b)) throw httpError(409, 'This booking is already being booked');
  if ((checked || body?.incoterm !== undefined) && body?.incoterm !== terms.of(b.option).incoterm) throw httpError(409, `The customer confirmed ${terms.of(b.option).incoterm}: book the carrier with the same terms`);
  const { normNumber } = require('../services/carriers/catalog');
  const numbers = (Array.isArray(body?.tracking) ? body.tracking : [body?.tracking]).map(normNumber).filter(Boolean).slice(0, 10);
  if (!numbers.length) throw httpError(400, 'Enter the tracking number');
  const labelUrl = text(body?.label_url, 500);
  if (labelUrl && !/^https:\/\//.test(labelUrl)) throw httpError(400, 'The label link must start with https://');
  // The label as a PDF file (MaltaPost prints it on its own website), kept with the booking like DHL's
  const pdf = body?.label_pdf ? Buffer.from(String(body.label_pdf), 'base64') : null;
  if (pdf && (pdf.length > 2.5e6 || pdf.subarray(0, 5).toString('latin1') !== '%PDF-')) throw httpError(400, 'The label must be a PDF file up to 2.5 MB');
  const cost = body?.cost_minor === undefined ? null : Number(body.cost_minor);
  if (cost !== null && (!Number.isInteger(cost) || cost < 0 || cost > 1e7)) throw httpError(400, 'Carrier cost in cents');
  const out = move(id, ['paid', 'attention'], 'booked', { buying: null, purchase_unclear: false, tracking: { carrier: b.option.carrier, numbers }, label_urls: labelUrl ? [labelUrl] : [], ...(pdf && !labelUrl ? { label_docs: [storeDoc(b, 'label', pdf.toString('base64'))] } : {}), carrier_cost_minor: cost ?? b.option.cost_minor, booked_via: 'manual' }, checked ? 'booked by hand after a check with the carrier' : 'booked by hand', user?.email || user?.id);
  await flush();
  sendBooked(out);
  return adminView(out);
}

/** The carrier's terms today against the ones the customer confirmed. Different or no longer proven: nothing is bought. */
async function assertSameTerms(b, row, user) {
  if (!b.option.terms || terms.same(b.option.terms, terms.resolve(row, b.shipment))) return; // older bookings have no terms on record
  move(b.id, ['paid'], 'attention', {}, `the carrier no longer confirms ${b.option.terms.incoterm} for this service`, user?.email); await flush();
  throw httpError(409, `The carrier no longer confirms the terms the customer accepted (${b.option.terms.incoterm}). Nothing was booked; the booking is marked for attention.`);
}

/** EasyPost bookings: buy the labels for the quoted carrier and service. Only with EASYPOST_LABELS=1. */
async function bookAuto(id, user, { again = false, hs_code } = {}) {
  const b = need(id);
  if (b.status !== 'paid') throw httpError(409, `Only a paid booking can be booked (this one is: ${statusLabel(b.status)})`);
  if (interrupted(b)) throw httpError(409, 'The last purchase was cut off. Check with the carrier: if it is booked, enter the tracking number by hand; if not, cancel the booking');
  if (b.buying) throw httpError(409, 'This booking is already being booked');
  if (b.option.id.startsWith('dhl:')) return bookDhl(b, user);
  if (b.option.id.startsWith('maltapost:')) return orderMaltaPost(b, user, again, hs_code);
  if (b.option.id.startsWith('sendcloud:')) return bookSendcloud(b, user, hs_code);
  if (!b.option.id.startsWith('easypost:')) throw httpError(400, 'Automatic booking works for DHL Express, EasyPost and Sendcloud offers; book this carrier by hand and enter the tracking number');
  if (process.env.EASYPOST_LABELS !== '1' || !process.env.EASYPOST_API_KEY) throw httpError(409, 'EasyPost labels are switched off (EASYPOST_LABELS=1 enables them)');
  const ep = require('./easypostProvider');
  const { offerEurMinor } = require('./ddp');
  const order = await ep.createOrder(b); // full addresses, the confirmed terms, customs
  const rate = (order.rates || []).find((r) => `easypost:${ep.codeOf(r)}` === b.option.id);
  if (!rate) { move(id, ['paid'], 'attention', {}, 'the quoted service is no longer offered', user?.email); await flush(); throw httpError(409, 'The carrier no longer offers this service. The booking is marked for attention.'); }
  await assertSameTerms(b, { terms: ep.termsOf(rate) }, user);
  const cost = offerEurMinor(rate.rate, rate.currency);
  if (!(cost > 0)) { // no price that can be compared with the quote: never bought
    move(id, ['paid'], 'attention', { easypost_order_id: order.id }, `carrier price cannot be read (${String(rate.currency || 'no currency').slice(0, 12)})`, user?.email); await flush();
    throw httpError(409, 'The carrier price cannot be compared with the quote. Nothing was bought; the booking is marked for attention.');
  }
  if (cost > Math.round(b.option.cost_minor * (1 + PRICE_RISE_LIMIT))) {
    move(id, ['paid'], 'attention', { easypost_order_id: order.id }, `carrier price rose to ${cost} (quoted ${b.option.cost_minor})`, user?.email); await flush();
    throw httpError(409, 'The carrier now asks more than 10% above the quote. Nothing was bought; the booking is marked for attention.');
  }
  // Claim before buying, so a second click cannot buy twice.
  let claimed = false;
  db.ship_bookings.update(id, (x) => { if (x.status !== 'paid' || x.buying) return x; claimed = true; return { ...x, buying: { order_id: order.id, at: now() }, events: event(x, 'paid', 'buying labels', user?.email) }; });
  if (!claimed) throw httpError(409, 'This booking is already being booked');
  await flush();
  let bought;
  try { bought = await ep.buyOrder(order.id, rate); health.ok('easypost', 'book'); } catch (e) {
    health.failed('easypost', 'book', e);
    // The carrier may or may not have sold the label (a timeout): cancelling needs a check in EasyPost first.
    move(id, ['paid'], 'attention', { buying: null, purchase_unclear: true, easypost_order_id: order.id }, `label purchase failed: ${String(e.message).slice(0, 120)}`, user?.email); await flush();
    throw httpError(502, 'The carrier refused the booking. Nothing more will be tried; the booking is marked for attention.');
  }
  const out = move(id, ['paid'], 'booked', { buying: null, easypost_order_id: order.id, tracking: { carrier: b.option.carrier, numbers: bought.numbers }, label_urls: bought.labels, carrier_cost_minor: cost, booked_via: 'easypost' }, 'labels bought', user?.email);
  await flush();
  sendBooked(out);
  return adminView(out);
}

/**
 * DHL Express bookings: label, customs invoice and a collection from the sender's door in one MyDHL request.
 * Only with DHL_LABELS=1. The price is checked again first (same product, same parcels); more than 10% above the
 * quoted cost stops here. A second click cannot book twice; a failed request is marked for a check in MyDHL.
 */
async function bookDhl(b, user) {
  const dhl = require('./dhlProvider');
  if (!dhl.labelsOn()) throw httpError(409, 'DHL booking is switched off (DHL_LABELS=1 and the DHL keys enable it)');
  const code = b.option.id.split(':')[1];
  const offers = await dhl.quote(b.shipment, { signal: AbortSignal.timeout(30000) }).catch((e) => { throw httpError(502, `DHL price check failed: ${e.message}`); });
  const now0 = offers.find((o) => o.code === code);
  if (!now0) { move(b.id, ['paid'], 'attention', {}, 'DHL no longer offers the quoted product', user?.email); await flush(); throw httpError(409, 'DHL no longer offers this service. The booking is marked for attention.'); }
  await assertSameTerms(b, now0, user);
  if (now0.cost_minor > Math.round(b.option.cost_minor * (1 + PRICE_RISE_LIMIT))) {
    move(b.id, ['paid'], 'attention', {}, `DHL price rose to ${now0.cost_minor} (quoted ${b.option.cost_minor})`, user?.email); await flush();
    throw httpError(409, 'DHL now asks more than 10% above the quote. Nothing was booked; the booking is marked for attention.');
  }
  let claimed = false;
  db.ship_bookings.update(b.id, (x) => { if (x.status !== 'paid' || x.buying) return x; claimed = true; return { ...x, buying: { via: 'dhl', at: now() }, events: event(x, 'paid', 'booking DHL', user?.email) }; });
  if (!claimed) throw httpError(409, 'This booking is already being booked');
  await flush();
  let r;
  try { r = await dhl.createShipment(b); health.ok('dhl', 'book'); } catch (e) {
    health.failed('dhl', 'book', e);
    // DHL may or may not have created the shipment (a timeout): cancelling needs a check in MyDHL first.
    move(b.id, ['paid'], 'attention', { buying: null, purchase_unclear: true }, `DHL booking failed: ${String(e.message).slice(0, 160)}`, user?.email); await flush();
    throw httpError(502, `DHL refused the booking (${String(e.message).slice(0, 160)}). Nothing more will be tried; the booking is marked for attention.`);
  }
  const labelDocs = r.labels.map((c) => storeDoc(b, 'label', c));
  const invoiceDoc = r.invoice ? storeDoc(b, 'customs-invoice', r.invoice) : null;
  const out = move(b.id, ['paid'], 'booked', {
    buying: null, tracking: { carrier: 'DHL Express', numbers: r.numbers }, label_docs: labelDocs, customs_invoice_doc: invoiceDoc,
    pickup: r.pickup ? { confirmation: r.pickup, requested_at: now() } : null, carrier_cost_minor: r.charge_minor ?? now0.cost_minor, booked_via: 'dhl'
  }, `DHL booked${r.pickup ? `, collection ${r.pickup}` : ''}`, user?.email);
  await flush();
  sendBooked(out);
  return adminView(out);
}

/**
 * Sendcloud bookings: the label of the quoted option. Only with SENDCLOUD_LABELS=1. Price and terms are checked again first.
 * Sendcloud keeps our booking number, so the same booking can never get two labels there.
 */
async function bookSendcloud(b, user, hsCode) {
  const sc = require('./sendcloudProvider');
  if (b.demo) throw httpError(409, 'This is an example booking');
  if (!sc.labelsOn()) throw httpError(409, 'Sendcloud labels are switched off (SENDCLOUD_LABELS=1 and the Sendcloud keys enable them)');
  const hs = String(hsCode || b.customs?.hs_code || '').replace(/[ .]/g, '');
  const stop = sc.blocker(b, hs); if (stop) throw httpError(400, stop);
  const found = await sc.current(b).catch((e) => { throw httpError(502, `Sendcloud price check failed: ${e.message}`); });
  if (!found) { move(b.id, ['paid'], 'attention', {}, 'Sendcloud no longer offers the quoted service', user?.email); await flush(); throw httpError(409, 'Sendcloud no longer offers this service. The booking is marked for attention.'); }
  await assertSameTerms(b, found.offer, user);
  const cost = found.offer.cost_minor;
  if (cost > Math.round(b.option.cost_minor * (1 + PRICE_RISE_LIMIT))) {
    move(b.id, ['paid'], 'attention', {}, `Sendcloud price rose to ${cost} (quoted ${b.option.cost_minor})`, user?.email); await flush();
    throw httpError(409, 'Sendcloud now asks more than 10% above the quote. Nothing was bought; the booking is marked for attention.');
  }
  let claimed = false;
  db.ship_bookings.update(b.id, (x) => { if (x.status !== 'paid' || x.buying) return x; claimed = true; return { ...x, buying: { via: 'sendcloud', at: now() }, ...(x.customs ? { customs: { ...x.customs, hs_code: hs } } : {}), events: event(x, 'paid', 'buying the Sendcloud label', user?.email) }; });
  if (!claimed) throw httpError(409, 'This booking is already being booked');
  await flush();
  let r;
  try { r = await sc.createShipment(need(b.id), found.option, hs); health.ok('sendcloud', 'book'); } catch (e) {
    health.failed('sendcloud', 'book', e);
    // Refused: no label exists. Anything else (a timeout, a failed announcement): check in Sendcloud before cancelling.
    move(b.id, ['paid'], 'attention', { buying: null, ...(e.refused ? {} : { purchase_unclear: true }) }, `Sendcloud booking failed: ${String(e.message).slice(0, 160)}`, user?.email); await flush();
    throw httpError(502, `The label was not made (${String(e.message).slice(0, 160)}). Nothing more will be tried; the booking is marked for attention.`);
  }
  const out = move(b.id, ['paid'], 'booked', {
    buying: null, sendcloud_shipment_id: r.id, tracking: { carrier: b.option.carrier, numbers: r.numbers }, label_docs: r.labels.map((c) => storeDoc(b, 'label', c)), customs_invoice_doc: r.customs ? storeDoc(b, 'customs-invoice', r.customs) : null,
    carrier_cost_minor: cost, booked_via: 'sendcloud'
  }, r.missing_labels ? `Sendcloud label made, but ${r.missing_labels} label file(s) could not be read: print them in Sendcloud and send them to the sender` : 'Sendcloud label made', user?.email);
  await flush();
  if (!r.missing_labels) sendBooked(out); // that email says the label is ready to print
  return adminView(out);
}

/**
 * MaltaPost: one work order per parcel, from the booking's own details. Nothing is charged by this: staff then pay and print
 * the label on the eSellers website and save its tracking number and PDF (bookManual), so the booking stays `paid` here.
 * After an answer that was lost, `again` is needed: the work order may already exist.
 */
const ordering = new Set();
async function orderMaltaPost(b, user, again, hsCode) {
  if (b.demo) throw httpError(409, 'This is an example booking');
  const hs = String(hsCode || b.customs?.hs_code || '').replace(/[ .]/g, '');
  if (b.customs && !require('../services/maltapost').HS.test(hs)) throw httpError(400, 'HS code: 6, 8 or 10 digits');
  if (ordering.has(b.id)) throw httpError(409, 'This booking is already being sent to MaltaPost');
  const done = [...(b.maltapost?.work_orders || [])];
  if (b.shipment.parcels.every((_, i) => done[i])) throw httpError(409, `The work order exists already: ${done.join(', ')}`);
  if (b.maltapost?.unclear && !again) throw httpError(409, 'The last try got no answer. Check the eSellers website first: the work order may be there');
  const by = user?.email || user?.id;
  const save = async (patch, note) => { db.ship_bookings.update(b.id, (x) => ({ ...x, maltapost: { work_orders: [...done], unclear: false, ...patch }, events: event(x, x.status, note, by) })); await flush(); };
  if (b.customs && hs !== b.customs.hs_code) b = db.ship_bookings.update(b.id, (x) => ({ ...x, customs: { ...x.customs, hs_code: hs } }));
  ordering.add(b.id);
  try {
    for (const [i, p] of b.shipment.parcels.entries()) {
      if (done[i]) continue;
      if (need(b.id).status !== 'paid') throw httpError(409, 'This booking changed; reload and try again');
      // Written first: if the server stops in the middle, the next try asks for a check
      await save({ unclear: true }, `sending parcel ${i + 1} to MaltaPost`);
      try {
        done[i] = (await require('../services/maltapost').create({ ...require('./maltapostProvider').workOrder(b, p), again }, { key: `${b.ref}:${i}` })).number;
      } catch (e) {
        const lost = e.status === 502 && /Check the eSellers website/.test(e.message);
        health.failed('maltapost', 'book', e);
        await save({ unclear: lost }, `MaltaPost: ${String(e.message).slice(0, 160)}`);
        throw e;
      }
      health.ok('maltapost', 'book');
      await save({}, `MaltaPost work order ${done[i]}`);
    }
  } finally { ordering.delete(b.id); }
  return adminView(need(b.id));
}

/** The sender gets the tracking number and the label link once the carrier is booked (best effort). */
function sendBooked(b) {
  if (!b || !b.sender.email) return;
  const n = b.tracking.numbers.join(', ');
  const pickup = b.pickup ? `${b.option.carrier} will collect the parcel from your address (collection ${b.pickup.confirmation}).` : b.option.dropoff ? 'Hand the parcel in at the post office.' : 'Hand the parcel to the carrier or wait for the collection.';
  require('../mailer').send({ to: b.sender.email, key: `ksb:${b.id}`, kind: 'order', lang: b.lang || undefined, subject: `Kinan Ship ${b.ref}: booked with ${b.option.carrier}`, title: 'Your shipment is booked',
    lines: [`${b.option.carrier} tracking: ${n}`, ...(b.stored_parcel_id ? ['Our warehouse puts the label on the parcel and hands it to the carrier. You have nothing to do.'] : ['Print the label from your booking page (the link in your booking email) and stick it on the parcel.', pickup]), terms.line(terms.of(b.option))],
    ar: { subject: `Kinan Ship ${b.ref}: تم الحجز مع ${b.option.carrier}`, title: 'تم حجز شحنتك', lines: [`رقم التتبع لدى ${b.option.carrier}: ${n}`, ...(b.stored_parcel_id ? ['يضع مستودعنا البوليصة على الطرد ويسلّمه لشركة الشحن. لا يلزمك فعل شيء.'] : ['اطبع البوليصة من صفحة حجزك (الرابط في رسالة الحجز) وألصقها على الطرد.', b.pickup ? `ستستلم ${b.option.carrier} الطرد من عنوانك (رقم الاستلام ${b.pickup.confirmation}).` : 'سلّم الطرد لشركة الشحن أو انتظر موعد الاستلام.']), terms.line(terms.of(b.option), 'ar')] } }).catch(() => {});
}

async function delivered(id, user) {
  const out = move(id, ['booked'], 'delivered', {}, null, user?.email || user?.id);
  if (!out) throw httpError(409, 'Only a booked shipment can be marked delivered');
  await flush();
  return adminView(out);
}

/** Cancel before the carrier is booked. A paid booking is refunded in full, once. */
async function cancel(id, user, reason = '', { checkedCarrier = false } = {}) {
  const b = need(id);
  const by = user?.email || user?.id;
  if (b.status === 'pending_payment') {
    const out = move(id, ['pending_payment'], 'cancelled', {}, text(reason, 200) || null, by); await flush();
    return adminView(out);
  }
  if (!['paid', 'attention'].includes(b.status) || (b.buying && !interrupted(b)) || b.tracking) throw httpError(409, 'This booking cannot be cancelled here (the carrier may already be booked)');
  if ((b.purchase_unclear || b.buying) && !checkedCarrier) throw httpError(409, 'A label purchase failed for this booking: check with the carrier (MyDHL, EasyPost or Sendcloud) that nothing was booked, then confirm');
  if (ordering.has(b.id)) throw httpError(409, 'This booking is being sent to MaltaPost');
  if (b.maltapost && (b.maltapost.unclear || b.maltapost.work_orders.some(Boolean)) && !checkedCarrier) throw httpError(409, 'This booking has a MaltaPost work order: check with the carrier (eSellers website) that it is removed and not paid, then confirm');
  const claimed = move(id, ['paid', 'attention'], 'refunding', { buying: null }, text(reason, 200) || null, by);
  if (!claimed) throw httpError(409, 'This booking changed; reload and try again');
  await flush();
  try {
    if (b.payment.provider === 'stripe' && /^pi_/.test(b.payment.intent_id || '')) await stripe.refundIntent(b.payment.intent_id);
  } catch (e) {
    move(id, ['refunding'], 'attention', {}, `refund failed: ${String(e.message).slice(0, 120)}`, by); await flush();
    throw httpError(502, 'The refund failed. The booking is marked for attention; try again later.');
  }
  const out = move(id, ['refunding'], 'refunded', { refunded_at: now() }, null, by);
  await flush();
  return adminView(out);
}

module.exports = { saveQuote, create, paid, view, history, requestCancel, carrierDelivered, demoPay, expire, invoice, adminInvoice, label, adminLabel, adminCustomsInvoice, bookDhl, checkUnpaid, list, bookManual, bookAuto, orderMaltaPost, delivered, cancel, interrupted, customerView, STATUS, QUOTE_TTL_MS };
