// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * What the customer may know about import duty and tax on an order. Read-only: it repeats what checkout stored on the
 * order (`consolidation` for Kinan's own products, `import_detail` for sellers' products) and works out nothing new, so
 * a later change of a tax rate never changes an old order.
 *
 * Each line is covered (true), not covered (false: customs may ask the customer to pay) or unknown (null: the order
 * holds no record of it). "Nothing to pay on delivery" is said only when every line is covered.
 * Items sent from the warehouse: who pays depends on the courier, so staff say it when the box leaves (`duties_paid_by` on
 * the shipment, warehouse.js). Until then they are "not covered".
 * Never returned: supplier cost, margin, card fees (`parcels[].fees`) and the supplier behind a line.
 */
const db = require('../db');
const money = (v) => Math.round(Number(v) * 100) / 100;
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function kinanSeller() { try { return require('./buyforme').systemSeller().id; } catch { return 'sel_kinan'; } }

function coverage(o, payer = null) {
  const kinan = kinanSeller();
  const recorded = Boolean(o.consolidation?.parcels?.length);
  const own = (l) => l.direct && !l.from_kinan && l.seller_id === kinan;
  // Sellers' supplier-shipped products: one charge per product. A cart where only some were charged does not say which.
  const sellers = new Set(o.lines.filter((l) => l.direct && !l.route_pricing && !own(l)).map((l) => l.listing_id)).size;
  const charged = num(o.import_detail?.lines);
  return o.lines.map((l) => {
    if (l.route_pricing) return true; // approved delivered price: import charges are inside it
    if (!l.direct) return payer === 'kinan'; // the warehouse's shipping price does not include import charges
    if (own(l)) return recorded && num(l.cost_sale) > 0 ? true : null;
    if (charged && charged === sellers) return true;
    return charged ? null : false;
  });
}

/** One word for the whole cart or order: 'all' is the only one that allows "nothing to pay on delivery". */
const coverOf = (covered) => (!covered.length ? 'none' : covered.every((c) => c === true) ? 'all' : covered.includes(null) ? 'unknown' : covered.includes(true) ? 'part' : 'none');

/** `rate` and `total`: the currency and amount the customer was charged in (orders.js, buyerView). */
function summary(o, { rate = 1, total = o.total } = {}) {
  if (['cancelled', 'refunded'].includes(o.status) || !o.lines?.length) return null;
  const fromWarehouse = (l) => !l.direct && !l.route_pricing;
  const payer = (o.shipment_id && o.lines.some(fromWarehouse) && db.shipments.get(o.shipment_id)?.duties_paid_by) || null;
  const covered = coverage(o, payer);
  const cover = coverOf(covered);
  const parcels = o.consolidation?.parcels || [];
  const sum = (k) => money(parcels.reduce((a, p) => a + num(p[k]), 0) * rate);
  // `import_fee` also holds what a bigger parcel of own products added; that part is already in the parcels' duty and tax
  const paid = {
    duty: sum('duty'), handling: sum('handling'), tax: sum('tax'),
    import_fee: money(Math.max(0, num(o.import_fee) - num(o.consolidation?.extra)) * rate)
  };
  const charges = money(paid.duty + paid.handling + paid.tax + paid.import_fee);
  const itemised = charges > 0 && charges < total;
  return {
    cover, payer, estimated: o.consolidation?.tax_status === 'estimated',
    lines: o.lines.map((l, i) => ({ line_no: l.line_no, covered: covered[i], ...(payer && fromWarehouse(l) ? { payer } : {}) })),
    paid: itemised ? { ...paid, goods: money(total - charges) } : null
  };
}

module.exports = { summary, coverage, coverOf };
