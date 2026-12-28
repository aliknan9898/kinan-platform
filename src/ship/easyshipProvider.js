// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship ← Easyship (Public API 2024-09, POST /rates): one token, offers from the couriers enabled in the Easyship
 * account. Quotes only: no shipment is created and no label is bought.
 *
 *   EASYSHIP_API_TOKEN   required, with the scope public.rate:read.
 *   EASYSHIP_CATEGORY    optional item category sent for every parcel (default: the customer's own description).
 *
 * DDP is requested, and each offer keeps the Incoterm Easyship returns for that rate (none: unconfirmed). Kinan estimates duty and tax itself
 * (ddp.js), so Easyship's own duty and tax are taken out of its total, but only when the total clearly contains them.
 * Only a pickup that is not charged separately counts as collection from the door.
 * VERIFY with the owner's account: (1) the form has no street or state, so the city is sent in their place; (2) which
 * categories are accepted; (3) the names in available_handover_options; (4) permission to resell.
 */
const { missingOf, postJson, int } = require('./live');
const { offerEurMinor } = require('./ddp');
const terms = require('./terms');

const missing = missingOf(['EASYSHIP_API_TOKEN']);
const base = () => (process.env.EASYSHIP_API_URL || 'https://public-api.easyship.com/2024-09').replace(/\/$/, '');
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

const place = (p) => ({ line_1: p.city, city: p.city, state: p.city, postal_code: p.postal_code || null, country_alpha2: p.country });

/** The shipping cost without import duty and tax. When it is not clear that the total contains them, the full total stays. */
function shippingCharge(r) {
  const total = num(r.total_charge); const shipping = num(r.shipment_charge_total);
  const duties = num(r.import_duty_charge) + num(r.import_tax_charge);
  return shipping > 0 && duties > 0 && total - duties >= shipping - 0.01 ? total - duties : total;
}
const freePickup = (r) => (Array.isArray(r.available_handover_options) ? r.available_handover_options : []).some((o) => /pickup/i.test(String(o)) && !/paid/i.test(String(o)));

async function quote(shipment, { signal } = {}) {
  const description = shipment.goods.description || 'Goods';
  const each = Math.max(0.01, Math.round((shipment.goods.value / shipment.parcels.length) * 100) / 100);
  const body = {
    origin_address: place(shipment.from), destination_address: place(shipment.to), incoterms: 'DDP', calculate_tax_and_duties: true,
    insurance: { is_insured: false }, courier_settings: { show_courier_logo_url: false, apply_shipping_rules: false },
    shipping_settings: { units: { weight: 'kg', dimensions: 'cm' }, output_currency: 'EUR' },
    parcels: shipment.parcels.map((p) => ({
      total_actual_weight: p.weight_kg, box: { slug: null, length: p.length_cm, width: p.width_cm, height: p.height_cm },
      items: [{ description, category: process.env.EASYSHIP_CATEGORY || description, quantity: 1, actual_weight: p.weight_kg, declared_currency: 'EUR', declared_customs_value: each, origin_country_alpha2: shipment.from.country }]
    }))
  };
  const j = await postJson('Easyship', `${base()}/rates?per_page=100`, { signal, headers: { Authorization: `Bearer ${process.env.EASYSHIP_API_TOKEN.trim()}` }, body });
  return (j.rates || []).filter((r) => r.courier_service?.id && r.currency).map((r) => {
    const c = r.courier_service; const t = terms.stated(r.incoterms, 'Easyship', 'rate.incoterms');
    return {
      code: String(c.id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60), carrier: String(c.umbrella_name || c.name || 'Easyship').slice(0, 80), service: String(c.name || '').slice(0, 80),
      cost_minor: offerEurMinor(shippingCharge(r), r.currency), currency: 'EUR', days_min: int(r.min_delivery_time), days_max: int(r.max_delivery_time),
      pickup: freePickup(r), terms: t, ddp: t.incoterm === 'DDP', tracked: true
    };
  }).filter((x) => x.days_min !== null && x.days_max !== null && x.cost_minor > 0);
}

/** Offers depend on the couriers enabled in the account: switched on or off by the id seen in a price check. */
const services = () => [];

module.exports = { id: 'easyship', name: 'Easyship (multi-carrier)', configured: () => !missing().length, missing, services, quote, shippingCharge, freePickup };
