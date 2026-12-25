// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Carriers that are Kinan's own business (owner decision, 25 December 2026): customers, sellers and partners never see
 * MaltaPost or that a parcel starts in Malta. They read "Kinan Delivery" and follow the parcel on Kinan's own pages.
 * Stored records and every staff view keep the real name; eBay also gets it, because eBay checks the carrier.
 */
const NAME = 'Kinan Delivery';
const HIDDEN = /malta[\s_-]*post|بريد مالطا/i;
const ALL = new RegExp(HIDDEN.source, 'gi');

const isInternal = (carrier) => HIDDEN.test(String(carrier || ''));
const carrierName = (carrier) => (isInternal(carrier) ? NAME : carrier);
/** Free text from a carrier. */
const text = (v) => (v ? String(v).replace(ALL, NAME) : v);
/** The service as customers read it: an internal carrier's service names no country either. */
const service = (carrier, v) => (isInternal(carrier) ? text(v).replace(/\bmalta\b/gi, '').replace(/\s{2,}/g, ' ').trim() || 'Post' : v);
/** The public tracking page, or null: an internal carrier's page would name it. */
function url(carrier, number, stored = null) {
  if (isInternal(carrier) || isInternal(stored)) return null;
  return stored || require('../couriers').trackingUrl(carrier, number);
}
/** "DHL Express 123 — https://…" for emails; no link when there is none to show. */
const line = (carrier, number) => { const u = url(carrier, number); return `${carrier ? `${carrierName(carrier)} ` : ''}${number}${u ? ` — ${u}` : ''}`; };
/** Carrier steps as customers read them. */
const events = (list, carrier) => (list || []).map((e) => ({ ...e, ...(e.text ? { text: text(e.text) } : {}), ...(e.place && (isInternal(carrier) ? /malta/i : HIDDEN).test(e.place) ? { place: null } : {}) }));

module.exports = { NAME, isInternal, carrierName, text, service, url, line, events };
