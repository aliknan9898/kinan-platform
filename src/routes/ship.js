// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Kinan Ship: quotes, bookings, labels and administration. */
const auth = require('../auth');
const { httpError } = auth;
const { r, ADMIN, WH } = require('../http/router');
const { readJson, sendPdf, sendImage } = require('../http/respond');
const { throttleLight, clientIp, throttle, recordFailure } = require('../http/request');

// Kinan Ship: compare delivery offers (staff preview only for now, see docs/KINAN_SHIP.md)
const shipFor = (req) => { const q = require('../ship/quotes'); let u = null; try { u = auth.authenticate(req); } catch { u = null; } return q.enabledFor(u) ? q : null; };
const shipOn = (req) => { const q = shipFor(req); if (!q) throw httpError(404, 'Not found'); return q; };
r('GET', '/api/admin/ship', ADMIN, async () => require('../ship/quotes').adminView());
r('POST', '/api/admin/ship', ADMIN, async ({ req, user }) => require('../ship/quotes').saveSettings(await readJson(req), user));
r('POST', '/api/admin/ship/check', ADMIN, async ({ req }) => require('../ship/quotes').compareInternal(await readJson(req)));
r('GET', '/api/ship/carriers', null, async ({ req }) => { shipOn(req); return { carriers: require('../ship').carriers() }; });
r('GET', '/api/ship/config', null, async ({ req }) => shipOn(req).publicConfig());
r('GET', '/api/ship/warehouses', null, async ({ req }) => {
  shipOn(req); let u = null; try { u = auth.authenticate(req); } catch { u = null; }
  return { warehouses: await require('../services/customerWarehouses').forShip(u) };
});
r('POST', '/api/ship/quotes', null, async ({ req }) => {
  const q = shipOn(req); throttleLight(req); const b = await readJson(req);
  const ddp_only = b?.shows_terms !== true;
  if (!b?.stored_parcel) return q.compare(b, { ddp_only });
  return q.compare(await require('../services/storedShip').shipmentFor(b, signedIn(req)), { stored_parcel_id: String(b.stored_parcel), ddp_only });
});
// The signed-in customer's parcels in our warehouses, to send with Kinan Ship
r('GET', '/api/ship/parcels', null, async ({ req }) => { shipOn(req); const u = signedIn(req); return { parcels: u ? await require('../services/storedShip').forCustomer(u) : [] }; });
// Kinan Ship bookings (src/ship/bookings.js): same gate as the quotes. The customer follows a booking with its reference and
// the secret token from the booking link; failed lookups count towards the sign-in limit per IP.
const shipBookings = () => require('../ship/bookings');
const signedIn = (req) => { try { return auth.authenticate(req); } catch { return null; } };
const bookingToken = (url) => String(url.searchParams.get('t') || '');
r('POST', '/api/ship/bookings', null, async ({ req }) => {
  shipOn(req); throttle(clientIp(req)); throttleLight(req);
  let u = null; try { u = auth.authenticate(req); } catch { u = null; }
  return shipBookings().create(await readJson(req), u);
});
const bookingLookup = async (req, fn) => { const ip = clientIp(req); throttle(ip); try { return await fn(); } catch (e) { if (e.status === 404) recordFailure(ip); throw e; } };
r('GET', '/api/ship/bookings/:ref', null, async ({ req, url, params }) => { shipOn(req); return bookingLookup(req, () => shipBookings().view(params.ref, bookingToken(url), signedIn(req))); });
r('POST', '/api/ship/bookings/:ref/demo-pay', null, async ({ req, params }) => { shipOn(req); const b = await readJson(req); return bookingLookup(req, () => shipBookings().demoPay(params.ref, b.t, signedIn(req))); });
r('GET', '/api/ship/bookings/:ref/label', null, async ({ req, url, params, res }) => {
  shipOn(req);
  const l = await bookingLookup(req, async () => shipBookings().label(params.ref, bookingToken(url), Number(url.searchParams.get('n')) || 0));
  return sendLabel(res, l);
});
const sendLabel = (res, l) => {
  if (l.url) { res.writeHead(302, { Location: l.url, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }); return res.end(); }
  res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${l.name}"`, 'Content-Length': l.pdf.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  return res.end(l.pdf);
};
r('GET', '/api/ship/bookings/:ref/invoice', null, async ({ req, url, params, res }) => {
  shipOn(req);
  sendPdf(res, await bookingLookup(req, async () => shipBookings().invoice(params.ref, bookingToken(url), url.searchParams.get('lang'))));
});
// The tracking timeline alone, and the customer's wish to cancel (unpaid: cancelled now; paid: our team decides and refunds)
r('GET', '/api/ship/bookings/:ref/tracking', null, async ({ req, url, params }) => { shipOn(req); return bookingLookup(req, () => shipBookings().history(params.ref, bookingToken(url))); });
r('POST', '/api/ship/bookings/:ref/cancel', null, async ({ req, params }) => { shipOn(req); const b = await readJson(req); return bookingLookup(req, () => shipBookings().requestCancel(params.ref, b.t, signedIn(req))); });
// Control centre: providers, alerts, reports, and a test question to one provider (nothing is booked)
r('GET', '/api/admin/ship/control', ADMIN, async () => require('../ship').control());
r('POST', '/api/admin/ship/providers/:id/test', ADMIN, async ({ params }) => require('../ship').test(params.id));
r('GET', '/api/admin/ship/bookings/:id/invoice', ADMIN, async ({ params, url, res }) => { sendPdf(res, shipBookings().adminInvoice(params.id, url.searchParams.get('lang'))); });
r('GET', '/api/admin/ship/easypost-check', ADMIN, async () => require('../ship/easypostCheck').run());
// Go-live checklist: what is connected and the next step for each item (no keys or account numbers are returned)
r('GET', '/api/admin/ship/readiness', ADMIN, async () => require('../ship/readiness').view());
r('POST', '/api/admin/ship/readiness/check', ADMIN, async () => require('../ship/readiness').check());
r('GET', '/api/admin/ship/bookings/:id/label', ADMIN, async ({ params, url, res }) => sendLabel(res, shipBookings().adminLabel(params.id, Number(url.searchParams.get('n')) || 0)));
r('GET', '/api/admin/ship/bookings/:id/customs-invoice', ADMIN, async ({ params, res }) => sendLabel(res, shipBookings().adminCustomsInvoice(params.id)));
r('GET', '/api/admin/ship/bookings', ADMIN, async ({ url }) => ({ bookings: shipBookings().list({ status: url.searchParams.get('status') || undefined }) }));
r('POST', '/api/admin/ship/bookings/:id/book', ADMIN, async ({ req, params, user }) => { const b = await readJson(req); return b.auto === true ? shipBookings().bookAuto(params.id, user, { again: b.again === true, hs_code: b.hs_code }) : shipBookings().bookManual(params.id, b, user); });
r('POST', '/api/admin/ship/bookings/:id/delivered', ADMIN, async ({ params, user }) => shipBookings().delivered(params.id, user));
r('POST', '/api/admin/ship/bookings/:id/cancel', ADMIN, async ({ req, params, user }) => { const b = await readJson(req); return shipBookings().cancel(params.id, user, b.reason, { checkedCarrier: b.checked_carrier === true }); });

// Services on stored parcels (services/parcelCare.js): the customer's own requests, then the admin's prices and refunds
const care = () => require('../services/parcelCare');
const customer = (req) => { shipOn(req); const u = signedIn(req); if (!u) throw httpError(401, 'Sign in to choose a parcel from your storage'); return u; };
r('GET', '/api/ship/services', null, async ({ req }) => care().forCustomer(customer(req)));
r('POST', '/api/ship/services', null, async ({ req }) => { const u = customer(req); throttleLight(req); return care().create(await readJson(req), u); });
r('GET', '/api/ship/services/:id', null, async ({ req, params }) => care().view(params.id, customer(req)));
r('POST', '/api/ship/services/:id/demo-pay', null, async ({ req, params }) => care().demoPay(params.id, customer(req)));
r('POST', '/api/ship/services/:id/decision', null, async ({ req, params }) => { const u = customer(req); return care().decide(params.id, await readJson(req), u); });
r('POST', '/api/ship/services/:id/cancel', null, async ({ req, params }) => care().requestCancel(params.id, customer(req)));
r('GET', '/api/ship/services/:id/photos/:n', null, async ({ req, params, res }) => sendImage(res, care().customerPhoto(params.id, params.n, customer(req))));
r('GET', '/api/admin/ship/services', ADMIN, async () => care().adminView());
r('POST', '/api/admin/ship/services', ADMIN, async ({ req, user }) => care().saveSettings(await readJson(req), user));
r('POST', '/api/admin/ship/services/:id/refund', ADMIN, async ({ req, params, user }) => care().refund(params.id, user, (await readJson(req)).reason));
r('POST', '/api/admin/ship/services/:id/settle', ADMIN, async ({ req, params, user }) => care().settle(params.id, (await readJson(req)).action, user));

r('GET', '/api/warehouse/storage/:id/label', WH, async ({ params, url, res }) => sendLabel(res, require('../services/storedShip').label(params.id, Number(url.searchParams.get('n')) || 0)));

module.exports = { shipFor };
