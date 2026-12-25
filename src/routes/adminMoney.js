// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Admin: pricing, payouts, wallets, reports, taxes and shipping settings. */
const { config } = require('../config');
const db = require('../db');
const shopSvc = require('../services/storefront/shop');
const moneySvc = require('../services/money/money');
const shipping = require('../services/shipping/shipping');
const reports = require('../services/admin/reports');
const mailer = require('../mailer');
const fx = require('../services/money/fx');
const ops = require('../services/admin/ops');
const { httpError } = require('../auth');
const routePricing = require('../services/shipping/routePricing');
const { r, ADMIN, requireOwner, FIN, STAFF } = require('../http/router');
const { readJson } = require('../http/respond');

// Import duty and tax per country (all-inclusive prices of Kinan's own products, services/money/taxes.js)
r('GET', '/api/admin/taxes', ADMIN, async () => ({ countries: require('../services/money/taxes').table(), rules: require('../services/money/landed').rules() }));
r('PUT', '/api/admin/taxes/:cc', ADMIN, async ({ req, params, user }) => require('../services/money/taxes').setOverride(params.cc, await readJson(req), user));
r('GET', '/api/admin/pricing', ADMIN, async ({ user }) => {
  requireOwner(user);
  return { ...routePricing.load(), currency: config.currency, countries: require('../countries').MARKETS };
});
r('PATCH', '/api/admin/pricing', ADMIN, async ({ req, user }) => {
  requireOwner(user);
  const saved = routePricing.save(await readJson(req), user);
  await db.flush();
  return saved;
});
r('POST', '/api/admin/pricing/preview', ADMIN, async ({ req, user }) => {
  requireOwner(user);
  return routePricing.calculate(await readJson(req), routePricing.load());
});
r('GET', '/api/admin/pricing/products/:id', ADMIN, async ({ params, user }) => {
  requireOwner(user);
  const listing = db.listings.get(params.id);
  if (!listing || listing.seller_id !== 'sel_kinan' || listing.fulfillment !== 'direct' || listing.from_kinan) throw httpError(404, 'KINAN direct product not found.');
  return { title: listing.title, variants: listing.skus.map((s) => ({ id: s.mp_sku_id, label: s.props, cost: s.cost_sale ?? null, origin: require('../services/money/landed').originOf(listing, s) })) };
});
// Email the admin a sample of the PDF invoice customers get after paying (the latest paid order, or example items)
r('POST', '/api/admin/invoice/sample', ADMIN, async ({ user }) => {
  const last = db.orders.all((o) => o.paid_at).sort((a, b) => b.paid_at - a.paid_at)[0];
  const sample = last || { id: `ord_${require('crypto').randomBytes(8).toString('hex')}`, buyer_id: user.id, created_at: Date.now(), paid_at: Date.now(), currency: config.currency, charge: { currency: 'eur', rate: fx.chargeRate('EUR') || 0.92, total: 0 },
    shipping_address: { name: user.name || 'Kinan customer', line1: 'Triq il-Kbira 10', city: 'Valletta', postal_code: 'VLT 1000', country: 'Malta', phone: '+356 7900 0000' },
    lines: [{ title: 'Waterproof Fleece-Lined Hiking Jacket', props: 'Color: Black · Size: XL', qty: 1, price: 45.5 }, { title: 'Insulated Water Bottle 750 ml', props: 'Color: Sage green', qty: 2, price: 12 }],
    subtotal: 69.5, shipping_fee: 8.5, discount: 6.95, coupon_code: 'WELCOME10', total: 71.05, payment: { provider: 'demo' } };
  const f = ops.invoicePdf(sample);
  const rec = await mailer.send({ to: user.email, kind: 'test', subject: `Sample invoice ${ops.invoiceNo(sample)}`, title: 'This is the invoice your customers receive',
    lines: [last ? `Attached: the invoice of your latest paid order (${last.id.slice(-8).toUpperCase()}), exactly as the customer received it.` : 'Attached: a sample invoice with example items (no real order yet).', 'Customers get it automatically with their order confirmation after paying, and can download it from their order.'],
    ar: { subject: `نموذج فاتورة ${ops.invoiceNo(sample)}`, title: 'هذه الفاتورة التي يستلمها زبائنك', lines: [last ? `مرفقة: فاتورة آخر طلب مدفوع (${last.id.slice(-8).toUpperCase()}) كما وصلت للزبون.` : 'مرفقة: فاتورة تجريبية بمنتجات مثال (لا يوجد طلب حقيقي بعد).', 'يستلمها الزبون تلقائياً مع تأكيد الطلب بعد الدفع، ويمكنه تحميلها من صفحة طلبه.'] },
    attachments: [{ name: f.name, content: f.body.toString('base64') }] });
  return { status: rec?.status, to: user.email, error: rec?.error || null, from_order: Boolean(last) };
});
r('GET', '/api/admin/wallet/:id', FIN, async ({ params }) => shopSvc.walletOf(params.id));
r('POST', '/api/admin/wallet/:id', FIN, async ({ req, params, user }) => shopSvc.adminAdjust(params.id, await readJson(req), user));
r('GET', '/api/admin/settings/shipping', STAFF, async () => ({ ...shipping.settings(), fx: fx.status(), zones: shipping.ZONES.map(([id, name, countries]) => ({ id, name, countries })), markets: require('../countries').publicMarkets().map(([code, name]) => ({ code, name, zone: shipping.zoneOf(code) })) }));
r('POST', '/api/admin/fx/refresh', ADMIN, async () => { await fx.refresh({ force: true }); return fx.status(); });
r('PUT', '/api/admin/settings/shipping', ADMIN, async ({ req }) => shipping.saveSettings(await readJson(req)));
r('GET', '/api/admin/reports', FIN, async ({ url }) => reports.report(Object.fromEntries(url.searchParams)));
r('GET', '/api/admin/reports/orders.csv', FIN, async ({ url, res }) => {
  const csv = reports.ordersCsv(Object.fromEntries(url.searchParams));
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="kinan-orders-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' });
  res.end(csv);
});
r('GET', '/api/admin/payouts', FIN, async ({ url }) => moneySvc.listPayouts({ status: url.searchParams.get('status') || undefined }));
// Payout settings (days, automatic sending, minimum and fee per method) and sending through PayPal / Stripe
r('GET', '/api/admin/payout-settings', FIN, async () => require('../services/money/payouts').view());
r('POST', '/api/admin/payout-settings', ADMIN, async ({ req }) => require('../services/money/payouts').save(await readJson(req)));
r('POST', '/api/admin/payouts/:id/send', FIN, async ({ params, user }) => require('../services/money/payouts').send(params.id, user));
r('POST', '/api/admin/payouts/:id/reconcile', FIN, async ({ req, params, user }) => require('../services/money/payouts').reconcile(params.id, await readJson(req), user));
r('POST', '/api/admin/payout-methods/:sid/:id/send-test', FIN, async ({ params, user }) => require('../services/money/payouts').sendTest(params.sid, params.id, user));
r('GET', '/api/admin/payout-methods', FIN, async ({ url }) => moneySvc.adminMethods({ status: url.searchParams.get('status') || undefined }));
r('POST', '/api/admin/payout-methods/:sid/:id', FIN, async ({ req, params, user }) => moneySvc.decideMethod(params.sid, params.id, await readJson(req), user));
r('POST', '/api/admin/payouts/:id', FIN, async ({ req, params, user }) => moneySvc.decidePayout(params.id, await readJson(req), user));
