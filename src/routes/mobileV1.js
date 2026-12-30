// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/*
 * The KINAN Shop app's versioned API (/api/v1). A stable, explicit contract over the services the website already
 * uses; the website keeps its own routes. Conventions:
 *   - money is an integer in minor units with its ISO currency next to it (`fee_minor` + `currency`);
 *   - every answer lists only what a customer may see (no supplier names, costs or internal notes);
 *   - nothing here moves money: payment stays on the existing Stripe routes.
 *
 *   POST /api/v1/checkout/estimate-shipping   public: delivered (DDP) price + delivery window for a cart
 *   GET  /api/v1/orders/:id/tracking          buyer: consolidation progress + international tracking
 *   POST /api/v1/rma/uploads                  buyer: pre-signed direct uploads for return evidence (R2)
 *   POST /api/v1/rma                          buyer: open a return with uploaded evidence (ERP returns engine)
 *   GET  /api/v1/rma                          buyer: their returns
 *   GET  /api/v1/rma/evidence/:id.:ext        staff: 302 to a 5-minute read link
 *
 * Returns and consolidation groups come from the ERP (feat/integrated-erp-logistics). Until that code is present AND
 * ERP_ENABLED=1, the returns routes answer 503 RMA_UNAVAILABLE and tracking reports `consolidation: null`.
 */
const crypto = require('crypto');
const db = require('../db');
const { config } = require('../config');

const minor = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100) : 0; };
const round2 = (v) => Math.round(Number(v) * 100) / 100;

/** "7–12" / "7-12" / "8" → { min_days, max_days }; anything else → null. */
function parseDays(days) {
  const m = String(days ?? '').match(/^\s*(\d{1,3})\s*(?:[–—-]\s*(\d{1,3}))?\s*$/);
  if (!m) return null;
  const a = Number(m[1]); const b = m[2] ? Number(m[2]) : a;
  return a > 0 && b >= a ? { min_days: a, max_days: b } : null;
}
/** Whether the configured day ranges are business days (owner setting) or calendar days (default). */
const dayUnit = () => (String(process.env.DELIVERY_DAYS_UNIT || '').toLowerCase() === 'business' ? 'business_days' : 'calendar_days');

/** Carrier name as stored on a shipment → the code the app knows. Unknown carriers stay OTHER (name still shown). */
function carrierCode(name) {
  const s = String(name || '');
  if (/\bEUB\b|e-?packet|e-?邮宝/i.test(s)) return 'EUB';
  if (/\bSFC\b|sendfromchina|三态/i.test(s)) return 'SFC';
  if (/\b4PX\b|递四方/i.test(s)) return '4PX';
  return 'OTHER';
}

// ---------------------------------------------------------------------------------------------------------------
// ERP access (optional: the ERP code lives on another branch until the owner merges it)
// ---------------------------------------------------------------------------------------------------------------
function optional(path) {
  try { return require(path); } catch (e) { if (e && e.code === 'MODULE_NOT_FOUND' && String(e.message).includes(path.replace(/^\.\.?\//, ''))) return null; throw e; }
}
const erpReady = () => { const pg = optional('../erp/pg'); return Boolean(pg && pg.enabled()); };

async function consolidationFor(orderId, customerId) {
  if (!erpReady()) return null;
  try {
    const rows = (await optional('../erp/pg').tx((c) => c.query(
      `SELECT g.group_code, g.status, g.expected_parcel_count, g.arrived_parcel_count, o.carrier_code, o.international_tracking_no, o.status AS package_status
         FROM inbound_supplier_parcels p
         JOIN consolidation_groups g ON g.id = p.consolidation_group_id
         LEFT JOIN outbound_packages o ON o.consolidation_group_id = g.id
        WHERE p.order_id = $1 AND g.customer_id = $2
        ORDER BY g.created_at DESC LIMIT 1`, [orderId, customerId]))).rows;
    const g = rows[0];
    if (!g) return null;
    return {
      group_code: g.group_code, status: g.status,
      parcels_expected: Number(g.expected_parcel_count) || 0, parcels_arrived: Number(g.arrived_parcel_count) || 0,
      package_status: g.package_status || null, carrier: g.carrier_code || null, tracking_number: g.international_tracking_no || null
    };
  } catch (e) {
    console.warn('[v1] consolidation lookup failed:', e.message); // tracking still answers without it
    return null;
  }
}

const defaults = () => ({
  storage: require('../services/evidenceStorage'),
  rma: () => (erpReady() ? optional('../services/rmaService') : null),
  consolidationFor,
  now: () => Date.now()
});
let deps = defaults();
/** Tests only: replace storage / returns engine / consolidation lookup. */
function _setDeps(over) { deps = over ? { ...defaults(), ...over } : defaults(); }

// ---------------------------------------------------------------------------------------------------------------
// Return evidence
// ---------------------------------------------------------------------------------------------------------------
const MEDIA = {
  'image/jpeg': { ext: 'jpg', max: 10 * 1024 * 1024 }, 'image/png': { ext: 'png', max: 10 * 1024 * 1024 },
  'image/webp': { ext: 'webp', max: 10 * 1024 * 1024 }, 'image/heic': { ext: 'heic', max: 10 * 1024 * 1024 },
  'video/mp4': { ext: 'mp4', max: 50 * 1024 * 1024 }, 'video/quicktime': { ext: 'mov', max: 50 * 1024 * 1024 },
  'video/webm': { ext: 'webm', max: 50 * 1024 * 1024 }
};
const EXTS = new Set(Object.values(MEDIA).map((m) => m.ext));
const MAX_FILES = 6;
const MAX_SLOTS_PER_ORDER_DAY = 30;
const SLOT_TTL = 24 * 3600e3;
const evidenceBase = () => `${String(config.publicBaseUrl || '').replace(/\/+$/, '')}/api/v1/rma/evidence/`;
const slotHash = (id) => crypto.createHash('sha256').update(`rma_upload|${id}`).digest('hex');

/** What the app may see of a return. Store-credit offers are left out: the app offers card refunds only. */
const rmaView = (r) => ({
  id: r.id, rma_code: r.rma_code, order_id: r.order_id, type: r.type, status: r.status,
  resolution: r.resolution === 'STORE_CREDIT' ? 'RESOLVED' : (r.resolution || null),
  offers: (Array.isArray(r.offers) ? r.offers : []).filter((o) => o && o.option !== 'STORE_CREDIT')
    .map((o) => ({ option: o.option, percent: Number(o.percent) || null, amount_minor: minor(o.amount_order), currency: String(o.currency || r.currency || '').toUpperCase() })),
  refund_minor: r.refund_amount == null ? null : minor(r.refund_amount), currency: r.currency ? String(r.currency).toUpperCase() : null,
  return_hub: r.return_hub || null, return_label_ref: r.return_label_ref || null,
  replacement_order_id: r.replacement_order_id || null, created_at: r.created_at || null
});

function register(r, { BUYER, STAFF, WH }, { readJson, httpError, throttleLight, shippingQuote }) {
  const fail = (status, code, message) => Object.assign(httpError(status, message), { code });
  const engine = () => { const m = deps.rma(); if (!m) throw fail(503, 'RMA_UNAVAILABLE', 'Returns in the app are not available yet. Please use the website.'); return m; };
  const engineCall = async (fn) => {
    try { return await fn(); } catch (e) {
      if (e && e.code && /^(ERP|RMA|LEDGER|CARRIER)_/.test(e.code)) throw fail(Number(e.status) >= 400 && Number(e.status) < 600 ? Number(e.status) : 409, e.code, e.message);
      throw e;
    }
  };
  const ownOrder = (user, id) => { const o = db.orders.get(id); if (!o || o.buyer_id !== user.id) throw httpError(404, 'Order not found'); return o; };

  r('POST', '/api/v1/checkout/estimate-shipping', null, async ({ req }) => {
    throttleLight(req);
    const b = await readJson(req);
    const country = String(b.country_code || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) throw httpError(400, 'Choose a delivery country');
    const q = await shippingQuote({ items: b.items, country_code: country });
    const fx = require('../services/fx');
    const sale = String(config.currency).toUpperCase();
    const asked = String(b.currency || '').toUpperCase();
    let display = fx.CHARGE.includes(asked) ? asked : fx.currencyFor(q.country_code || country);
    let rate = display === sale ? 1 : fx.chargeRate(display);
    if (!(rate > 0)) { display = sale; rate = 1; }
    const fee = Number(q.fee) || 0;
    const groups = (q.delivery_groups || []).map((g) => ({ kind: g.kind, ...(parseDays(g.days) || { min_days: null, max_days: null }), line_indexes: g.line_indexes }));
    const windows = [parseDays(q.days), ...groups.filter((g) => g.max_days).map((g) => ({ min_days: g.min_days, max_days: g.max_days }))].filter(Boolean);
    const importFee = Number(q.import_fee) || 0;
    return {
      country_code: q.country_code || country,
      currency: sale,
      fee_minor: minor(fee),
      import_fee_minor: minor(importFee),
      taxes_included: q.taxes_included === true,
      // Duties and import VAT of every item are collected by KINAN at checkout (in the price or as the import fee): nothing to pay on delivery
      ddp: q.import_cover === 'all' && (q.taxes_included === true || importFee > 0),
      import_cover: q.import_cover,
      included: q.included ? { duty_minor: minor(q.included.duty), handling_minor: minor(q.included.handling), tax_minor: minor(q.included.tax) } : null,
      display: { currency: display, rate, fee_minor: minor(round2(fee * rate)) },
      delivery_window: windows.length ? { min_days: Math.min(...windows.map((w) => w.min_days)), max_days: Math.max(...windows.map((w) => w.max_days)), unit: dayUnit() } : null,
      groups,
      note: typeof q.note === 'string' && q.note ? q.note : null
    };
  });

  r('GET', '/api/v1/orders/:id/tracking', BUYER, async ({ user, params }) => {
    ownOrder(user, params.id);
    const orders = require('../services/orders');
    const o = await require('../services/tracking').freshen(params.id);
    const v = orders.buyerView(o);
    const events = (list) => (Array.isArray(list) ? list : []).map((e) => ({ at: e.at || null, text: String(e.text || e.description || ''), place: e.place || null }));
    const shipments = [];
    if (v.tracking && v.tracking.number) {
      shipments.push({ source: 'warehouse', carrier: carrierCode(v.tracking.carrier), carrier_name: v.tracking.carrier || null, tracking_number: v.tracking.number,
        url: v.tracking.url || null, stage: v.tracking.track ? Number(v.tracking.track.stage) || 0 : null, events: events(v.tracking.track?.events) });
    }
    for (const d of v.direct || []) {
      for (const t of d.tracking || []) {
        if (!t.number) continue;
        shipments.push({ source: 'direct', carrier: carrierCode(t.carrier), carrier_name: t.carrier || null, tracking_number: t.number, url: t.url || null,
          stage: d.track ? Number(d.track.stage) || 0 : null, state: d.state || null, events: events(d.track?.events) });
      }
    }
    const consolidation = await deps.consolidationFor(o.id, user.id);
    if (consolidation && consolidation.tracking_number && !shipments.some((s) => s.tracking_number === consolidation.tracking_number)) {
      shipments.unshift({ source: 'consolidated', carrier: carrierCode(consolidation.carrier), carrier_name: consolidation.carrier, tracking_number: consolidation.tracking_number, url: null, stage: null, events: [] });
    }
    return {
      order_id: v.id, status: v.status, status_label: v.status_label || null, placed_at: v.created_at || null,
      delivery_window: parseDays(v.shipping_days) ? { ...parseDays(v.shipping_days), unit: dayUnit() } : null,
      consolidation: consolidation ? { group_code: consolidation.group_code, status: consolidation.status, parcels_expected: consolidation.parcels_expected,
        parcels_arrived: consolidation.parcels_arrived, package_status: consolidation.package_status } : null,
      shipments
    };
  });

  r('POST', '/api/v1/rma/uploads', BUYER, async ({ req, user }) => {
    throttleLight(req);
    if (!deps.storage.enabled()) throw fail(503, 'UPLOADS_UNAVAILABLE', 'Photo and video uploads are not available yet. Please try again later.');
    const b = await readJson(req);
    const order = ownOrder(user, String(b.order_id || ''));
    const files = Array.isArray(b.files) ? b.files : [];
    if (!files.length || files.length > MAX_FILES) throw fail(422, 'RMA_BAD_EVIDENCE', `Add 1 to ${MAX_FILES} photos or videos`);
    const now = deps.now();
    const recent = db.tokens.all((x) => x.kind === 'rma_upload' && x.user_id === user.id && x.order_id === order.id && x.created > now - SLOT_TTL).length;
    if (recent + files.length > MAX_SLOTS_PER_ORDER_DAY) throw fail(429, 'RMA_UPLOAD_LIMIT', 'Too many uploads for this order today. Please try again tomorrow.');
    const specs = files.map((f) => {
      const type = String(f?.content_type || '').toLowerCase();
      const size = Number(f?.size_bytes);
      const m = MEDIA[type];
      if (!m) throw fail(422, 'RMA_BAD_EVIDENCE', 'Photos must be JPEG, PNG, WebP or HEIC; videos MP4, MOV or WebM');
      if (!Number.isInteger(size) || size < 1 || size > m.max) throw fail(422, 'RMA_BAD_EVIDENCE', `Each ${type.startsWith('video/') ? 'video' : 'photo'} must be under ${m.max / 1048576} MB`);
      return { type, size, ext: m.ext };
    });
    const uploads = specs.map((s) => {
      const id = crypto.randomBytes(16).toString('hex');
      const key = `rma/${id}.${s.ext}`;
      db.tokens.insert({ kind: 'rma_upload', token_hash: slotHash(id), user_id: user.id, order_id: order.id, key, created: now, expires_at: now + SLOT_TTL });
      return {
        method: 'PUT', upload_url: deps.storage.uploadUrl(key, { contentType: s.type, size: s.size, now: new Date(now) }),
        headers: { 'Content-Type': s.type, 'Content-Length': String(s.size) },
        evidence_url: `${evidenceBase()}${id}.${s.ext}`, expires_at: now + 900e3
      };
    });
    return { uploads };
  });

  r('POST', '/api/v1/rma', BUYER, async ({ req, user }) => {
    throttleLight(req);
    const rma = engine();
    const b = await readJson(req);
    const order = ownOrder(user, String(b.order_id || ''));
    const urls = Array.isArray(b.evidence_urls) ? b.evidence_urls.map(String) : [];
    if (urls.length > MAX_FILES) throw fail(422, 'RMA_BAD_EVIDENCE', `Add up to ${MAX_FILES} photos or videos`);
    const base = evidenceBase();
    for (const u of urls) {
      const m = u.startsWith(base) && u.slice(base.length).match(/^([a-f0-9]{32})\.([a-z0-9]{3,4})$/);
      const slot = m && EXTS.has(m[2]) && db.tokens.find((x) => x.kind === 'rma_upload' && x.token_hash === slotHash(m[1]));
      if (!slot || slot.user_id !== user.id || slot.order_id !== order.id || slot.expires_at < deps.now()) {
        throw fail(422, 'RMA_BAD_EVIDENCE', 'A photo or video was not uploaded for this order. Please add it again.');
      }
      if (!(await deps.storage.exists(slot.key))) throw fail(422, 'RMA_EVIDENCE_MISSING', 'A photo or video did not finish uploading. Please add it again.');
    }
    const out = await engineCall(() => rma.openRma({ orderId: order.id, customerId: user.id, type: b.type, lines: Array.isArray(b.lines) ? b.lines.map(String) : undefined, evidenceUrls: urls, note: b.note }));
    return rmaView(rma.customerView(out));
  });

  r('GET', '/api/v1/rma', BUYER, async ({ user }) => {
    const rma = engine();
    return { returns: (await engineCall(() => rma.listRmas({ customerId: user.id }))).map((x) => rmaView(rma.customerView(x))) };
  });

  // Staff open evidence from the returns desk; the bucket stays private
  r('GET', '/api/v1/rma/evidence/:id\\.:ext', [...new Set([...STAFF, ...WH])], async ({ params, res }) => {
    if (!/^[a-f0-9]{32}$/.test(params.id) || !EXTS.has(params.ext)) throw httpError(404, 'Not found');
    if (!deps.storage.enabled()) throw httpError(404, 'Not found');
    res.writeHead(302, { Location: deps.storage.viewUrl(`rma/${params.id}.${params.ext}`), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    res.end();
  });
}

module.exports = { register, parseDays, carrierCode, rmaView, _setDeps };
