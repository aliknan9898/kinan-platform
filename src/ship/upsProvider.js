// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship ← UPS (REST API: OAuth client credentials, Rating v2409 "Shoptimeintransit", Tracking v1).
 * Written from UPS's published specification (github.com/UPS-API/api-documentation) and never run with a real account.
 *
 *   UPS_CLIENT_ID, UPS_CLIENT_SECRET   the app in the UPS developer portal
 *   UPS_ACCOUNT                        the shipper number (negotiated rates are asked for)
 *   UPS_TEST=1                         UPS's test environment (CIE)
 *
 * Quotes and tracking only. Terms: a rate does not say who pays duties, so across a customs border it stays unconfirmed;
 * the exception is service 072, which UPS itself names "Worldwide Economy DDP". Collection is not part of a rate.
 * VERIFY with the first real answer: rating with a town and no street, and the status types of tracking.
 */
const { missingOf, postJson, getJson, int } = require('./live');
const { offerEurMinor } = require('./ddp');
const terms = require('./terms');

const missing = missingOf(['UPS_CLIENT_ID', 'UPS_CLIENT_SECRET', 'UPS_ACCOUNT']);
const canTrack = () => !missingOf(['UPS_CLIENT_ID', 'UPS_CLIENT_SECRET'])().length;
const host = () => (process.env.UPS_TEST === '1' ? 'https://wwwcie.ups.com' : 'https://onlinetools.ups.com');
const SERVICES = { '01': 'Next Day Air', '02': '2nd Day Air', '03': 'Ground', '07': 'Worldwide Express', '08': 'Worldwide Expedited', 11: 'Standard', 12: '3 Day Select', 13: 'Next Day Air Saver', 14: 'Next Day Air Early', 54: 'Worldwide Express Plus', 59: '2nd Day Air A.M.', 65: 'Express Saver', '072': 'Worldwide Economy DDP' };

let token = null; // { value, until, for }
async function authorization(signal) {
  const who = `${host()} ${process.env.UPS_CLIENT_ID}`;
  if (token?.for === who && token.until > Date.now()) return token.value;
  let r;
  try {
    r = await fetch(`${host()}/security/v1/oauth/token`, { method: 'POST', signal, body: 'grant_type=client_credentials',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', Authorization: 'Basic ' + Buffer.from(`${process.env.UPS_CLIENT_ID.trim()}:${process.env.UPS_CLIENT_SECRET.trim()}`).toString('base64') } });
  } catch (e) { throw new Error(`UPS: ${e.name === 'AbortError' ? 'timeout' : 'unreachable'}`); }
  let j = {}; try { j = JSON.parse(await r.text()); } catch { j = {}; }
  if (!r.ok || !j.access_token) throw new Error(`UPS: HTTP ${r.ok ? 502 : r.status} — sign-in refused`);
  token = { value: `Bearer ${j.access_token}`, until: Date.now() + Math.max(60, (Number(j.expires_in) || 3600) - 120) * 1000, for: who };
  return token.value;
}
const headers = async (signal) => ({ Authorization: await authorization(signal), transId: require('crypto').randomBytes(16).toString('hex'), transactionSrc: 'kinan-ship' });
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const address = (p) => ({ AddressLine: [p.city], City: p.city.slice(0, 30), PostalCode: p.postal_code || undefined, CountryCode: p.country });

function offerOf(r) {
  const code = String(r.Service?.Code || ''); const price = r.NegotiatedRateCharges?.TotalCharge || r.TotalCharges || {};
  const summary = r.TimeInTransit?.ServiceSummary?.EstimatedArrival || {};
  const days = int(summary.TotalTransitDays) || int(summary.BusinessDaysInTransit) || int(r.GuaranteedDelivery?.BusinessDaysInTransit);
  const t = code === '072' ? terms.stated('DDP', 'UPS', 'RatedShipment.Service.Code=072') : terms.NONE;
  return { code, carrier: 'UPS', service: SERVICES[code] || `Service ${code}`, cost_minor: offerEurMinor(price.MonetaryValue, price.CurrencyCode), currency: 'EUR', days_min: days || null, days_max: days || null,
    pickup: true, pickup_confirmed: false, terms: t, ddp: t.incoterm === 'DDP', tracked: true };
}

async function quote(shipment, { signal } = {}) {
  const customs = shipment.from.country !== shipment.to.country; const day = new Date(Date.now() + 86400e3).toISOString().slice(0, 10).replace(/-/g, '');
  const body = { RateRequest: { Request: { RequestOption: 'Shoptimeintransit' }, Shipment: {
    Shipper: { ShipperNumber: process.env.UPS_ACCOUNT.trim(), Address: address(shipment.from) }, ShipFrom: { Address: address(shipment.from) }, ShipTo: { Address: address(shipment.to) },
    PaymentDetails: { ShipmentCharge: [{ Type: '01', BillShipper: { AccountNumber: process.env.UPS_ACCOUNT.trim() } }] },
    ShipmentRatingOptions: { NegotiatedRatesIndicator: 'Y' }, DeliveryTimeInformation: { PackageBillType: '03', Pickup: { Date: day, Time: '1000' } },
    ...(customs ? { InvoiceLineTotal: { CurrencyCode: 'EUR', MonetaryValue: String(Math.max(1, shipment.goods.value)) } } : {}),
    ShipmentTotalWeight: { UnitOfMeasurement: { Code: 'KGS' }, Weight: String(+shipment.parcels.reduce((a, p) => a + p.weight_kg, 0).toFixed(2)) },
    Package: shipment.parcels.map((p) => ({ PackagingType: { Code: '02' }, Dimensions: { UnitOfMeasurement: { Code: 'CM' }, Length: String(p.length_cm), Width: String(p.width_cm), Height: String(p.height_cm) }, PackageWeight: { UnitOfMeasurement: { Code: 'KGS' }, Weight: String(p.weight_kg) } }))
  } } };
  const j = await postJson('UPS', `${host()}/api/rating/v2409/Shoptimeintransit`, { signal, headers: await headers(signal), body });
  return list(j.RateResponse?.RatedShipment).map(offerOf).filter((x) => /^[A-Za-z0-9]{1,3}$/.test(x.code) && x.days_min > 0 && x.cost_minor > 0);
}

/** Every scan of one parcel, in the carrier's words: ./tracking.js gives them Kinan's stages. */
async function fetchTrack(number, { signal = AbortSignal.timeout(10000) } = {}) {
  const j = await getJson('UPS tracking', `${host()}/api/track/v1/details/${encodeURIComponent(number)}`, { signal, headers: await headers(signal) });
  const day = (d, t = '000000') => { const m = String(d || '').match(/^(\d{4})(\d\d)(\d\d)$/); const h = String(t || '').padStart(6, '0'); return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${h.slice(0, 2)}:${h.slice(2, 4)}:${h.slice(4, 6)}Z`) : NaN; };
  const pack = list(j.trackResponse?.shipment).flatMap((s) => list(s.package)).find((p) => !p.trackingNumber || p.trackingNumber === number) || {};
  const events = list(pack.activity).map((a) => ({ at: a.gmtDate ? day(a.gmtDate, String(a.gmtTime || '').replace(/\D/g, '')) : day(a.date, a.time), text: String(a.status?.description || '').trim().slice(0, 200),
    place: [a.location?.address?.city, a.location?.address?.countryCode || a.location?.address?.country].filter(Boolean).join(', '), raw: { code: a.status?.code || null, type: a.status?.type || null } })).filter((e) => Number.isFinite(e.at) && e.text);
  const eta = day(list(pack.deliveryDate).find((d) => d.type !== 'DEL')?.date);
  return { events, eta: Number.isFinite(eta) ? eta : null };
}

const services = () => [];
module.exports = { id: 'ups', name: 'UPS', configured: () => !missing().length, missing, services, quote, canTrack, fetchTrack, _reset: () => { token = null; } };
