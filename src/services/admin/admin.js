// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const db = require('../../db');
const { config, configProblems } = require('../../config');
const sellerAuth = require('../../taobao/sellerAuth');
const orders = require('../orders/orders');
const { httpError, publicUser } = require('../../auth');

const money = (n) => Math.round(Number(n) * 100) / 100;
const DAY = 86400e3;

function overview() {
  const all = db.orders.peek();
  const paid = all.filter((o) => !['pending_payment', 'cancelled'].includes(o.status));
  const since = Date.now() - 30 * DAY;
  const recent = paid.filter((o) => (o.paid_at || o.created_at) >= since);
  // The 30 days before, for the "+x% vs the previous 30 days" figure on the Admin app's overview
  const previous = paid.filter((o) => { const at = o.paid_at || o.created_at; return at >= since - 30 * DAY && at < since; });
  const led = db.ledger.peek((l) => l.status !== 'void');
  const byStatus = {};
  for (const o of all) byStatus[o.status] = (byStatus[o.status] || 0) + 1;

  // Daily revenue for the last 14 days
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - i);
    const end = start.getTime() + DAY;
    days.push({ date: `${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`, revenue: money(paid.filter((o) => (o.paid_at || 0) >= start.getTime() && (o.paid_at || 0) < end).reduce((a, o) => a + o.total, 0)) });
  }

  const alerts = [];
  for (const s of db.sellers.peek((x) => x.kyc?.state === 'submitted')) alerts.push({ kind: 'seller_kyc', id: s.id, text: `New seller to verify: ${s.shop_name} — open Sellers → Review` });
  for (const o of all.filter((x) => x.status === 'attention')) alerts.push({ kind: 'order', id: o.id, text: `Order ${o.id.slice(-8)} needs attention` });
  for (const o of all) for (const s of o.sub_orders || []) {
    if (/WAIT_BUYER_P/.test(s.status) && s.pay_deadline && Number(s.pay_deadline) - Date.now() < 6 * 3600e3) {
      alerts.push({ kind: 'pay_deadline', id: o.id, text: `Purchase order ${s.outer_purchase_id} payment deadline is close — ${db.sellers.get(s.seller_id)?.shop_name || ''}` });
    }
  }
  for (const s of db.sellers.peek((x) => x.status === 'active')) {
    const st = sellerAuth.status(s);
    if (!st.connected) alerts.push({ kind: 'seller_auth', id: s.id, text: `Seller ${s.shop_name} is not connected to the Distribution Platform` });
    else if (st.needs_reauth_soon) alerts.push({ kind: 'seller_auth', id: s.id, text: `${s.shop_name}'s authorization expires within a week` });
  }
  const aeS = require('../suppliers/aliexpress').status();
  if (aeS.api_configured && aeS.expired) alerts.push({ kind: 'setup', text: 'The AliExpress sign-in has expired: imports, price checks and automatic orders are stopped — reconnect the account in Connections' });
  else if (aeS.api_configured && aeS.needs_reauth_soon) alerts.push({ kind: 'setup', text: 'The AliExpress sign-in could not be renewed — reconnect the account in Connections before it expires' });
  const catalog = { active: 0, pending: 0, untranslated: false, losing: 0, paused: false };
  for (const l of db.listings.peek()) {
    if (l.status === 'pending_review') catalog.pending++;
    if (l.status === 'active') {
      catalog.active++;
      if (!l.title_ar) catalog.untranslated = true;
    }
    if (l.price_alert?.skus?.length) {
      catalog.losing++;
      if (l.price_alert.paused) catalog.paused = true;
    }
  }
  if (catalog.pending) alerts.push({ kind: 'listings', text: `${catalog.pending} product(s) awaiting your approval before buyers can see them` });
  for (const o of all) for (const s of (o.sub_orders || []).filter((x) => x.direct)) {
    if (!['cancelled', 'refunded'].includes(o.status) && s.status === 'AE_TO_BUY' && o.status !== 'pending_payment') alerts.push({ kind: 'order', id: o.id, text: `Order ${o.id.slice(-8)}: AliExpress item to order${s.error ? ` (${s.error})` : ''}` });
    if (s.status === 'AE_PLACED') alerts.push({ kind: 'pay_deadline', id: o.id, text: `Order ${o.id.slice(-8)}: pay the AliExpress order ${(s.purchase_ids || []).join(', ')}` });
  }
  if (catalog.losing) alerts.push({ kind: 'listings', text: `${catalog.losing} product(s) now cost more than their price after the last price sync${catalog.paused ? ' (AliExpress ones were paused)' : ''}` });
  const payReq = db.payouts.peek((p) => p.status === 'requested');
  if (payReq.length) alerts.push({ kind: 'payouts', text: `${payReq.length} seller withdrawal request(s) to pay` });
  const pmWait = db.sellers.peek().reduce((n, s) => n + (s.payout_methods || []).filter((m) => m.status === 'pending_test' || m.status === 'failed').length, 0);
  if (pmWait) alerts.push({ kind: 'payouts', text: `${pmWait} payout account(s) waiting for a test payment` });
  const retReq = db.returns.peek((r) => r.status === 'requested');
  if (retReq.length) alerts.push({ kind: 'returns', text: `${retReq.length} return request(s) to review` });
  const demoPaid = all.filter((o) => require('../../payments/stripe').isTestPayment(o) && !['pending_payment', 'cancelled', 'refunded'].includes(o.status));
  if (demoPaid.length) alerts.push({ kind: 'test_payments', text: `${demoPaid.length} order(s) were paid with TEST payments (card payments are not switched on) — don't buy their goods unless you know the customer` });
  if (!require('../ai/translate').provider() && catalog.untranslated)
    alerts.push({ kind: 'setup', text: 'Automatic Arabic translation is off — add DEEPL_API_KEY (free at deepl.com) in the server settings' });
  for (const o of all.filter((x) => x.qc_review === 'problem')) alerts.push({ kind: 'order', id: o.id, text: `Order ${o.id.slice(-8)}: the customer reported a problem with the warehouse photos${o.qc_note ? ` — “${o.qc_note.slice(0, 80)}”` : ''}` });
  const waitingMsgs = require('../accounts/messages').waiting();
  if (waitingMsgs.length) alerts.push({ kind: 'messages', text: `${waitingMsgs.length} customer message(s) waiting for a reply — open the order to answer` });
  const newRequests = db.requests.peek((r) => r.status === 'new').length;
  if (newRequests) alerts.push({ kind: 'requests', text: `${newRequests} customer item request(s) waiting for a reply` });
  const pendingSellers = db.sellers.peek((s) => s.status === 'pending').length;
  if (pendingSellers) alerts.push({ kind: 'sellers', text: `${pendingSellers} seller(s) awaiting approval` });

  return {
    currency: config.currency,
    kpis: {
      revenue_30d: money(recent.reduce((a, o) => a + o.total, 0)),
      revenue_prev_30d: money(previous.reduce((a, o) => a + o.total, 0)),
      orders_30d: recent.length,
      commission_total: money(led.reduce((a, l) => a + l.commission, 0)),
      payable_to_sellers: money(db.sellers.peek().reduce((a, x) => { const b = require('../money/money').sellerBalance(x.id); return a + b.available + b.requested; }, 0)),
      active_sellers: db.sellers.peek((s) => s.status === 'active').length,
      buyers: db.users.peek((u) => u.role === 'buyer').length,
      listings: catalog.active,
      listings_pending: catalog.pending
    },
    by_status: byStatus,
    daily: days,
    alerts: alerts.slice(0, 100),
    alerts_total: alerts.length,
    config_problems: configProblems(),
    webhook_urls: { taobao: `${config.publicBaseUrl}/webhooks/taobao`, stripe: `${config.publicBaseUrl}/webhooks/stripe`, oauth_callback: config.redirectUri },
    inbox_backlog: db.inbox.peek((m) => !m.processed).length
  };
}

function sellers() {
  return db.sellers.all((s) => !s.system).map((s) => {
    const u = db.users.get(s.user_id);
    const led = db.ledger.all((l) => l.seller_id === s.id && l.status !== 'void');
    return {
      id: s.id, shop_name: s.shop_name, status: s.status, commission_pct: s.commission_pct, auto_pay: s.auto_pay,
      email: u?.email, created_at: s.created_at, taobao: sellerAuth.status(s), verification: require('../accounts/kyc').summary(s),
      logo: require('../catalog/catalog').logoUrl(s), official: Boolean(s.official), company_approved: require('../catalog/brandShops').isCompanyApproved(s), paused_at: s.paused_at || null,
      listings: db.listings.peek((l) => l.seller_id === s.id && l.status === 'active').length,
      gross: money(led.reduce((a, l) => a + l.gross, 0)), net: money(led.reduce((a, l) => a + l.net, 0))
    };
  });
}

function updateSeller(id, { status, commission_pct, verified_manually }) {
  const s = db.sellers.get(id);
  if (!s) throw httpError(404, 'Seller not found');
  const patch = {};
  if (status !== undefined) {
    if (!['pending', 'active', 'suspended', 'paused'].includes(status)) throw httpError(400, 'Invalid status');
    // Pause: a temporary switch-off of a working shop (its products disappear from Kinan Shop); Resume puts it back
    if (status === 'paused' && s.status !== 'active') throw httpError(409, 'Only an active shop can be paused');
    const resuming = status === 'active' && s.status === 'paused';
    if (status === 'active' && !resuming && s.kyc?.state !== 'approved' && !verified_manually && !require('../catalog/brandShops').isCompanyApproved(s) && !s.official && !require('../../auth').isOwner(db.users.get(s.user_id))) throw httpError(409, 'This seller has not been verified yet — open Review in the Identity column first');
    patch.status = status;
    patch.paused_at = status === 'paused' ? Date.now() : null;
    // Closing date: the identity data is erased a set time after it (services/accounts/kycRetention.js)
    patch.closed_at = status !== 'suspended' ? null : s.status === 'suspended' ? s.closed_at || s.updated_at || Date.now() : Date.now();
    if (status === 'active' && verified_manually && s.kyc?.state !== 'approved') patch.kyc = { ...(s.kyc || {}), state: 'approved', decided_at: Date.now(), reason: null, manual: true };
  }
  if (commission_pct !== undefined) {
    const c = Number(commission_pct);
    if (!(c >= 0 && c <= 50)) throw httpError(400, 'Commission must be between 0 and 50%');
    patch.commission_pct = c;
  }
  const out = db.sellers.update(id, patch);
  if (patch.status === 'active' && !['active', 'paused'].includes(s.status)) require('../../notify').sellerApproved(out);
  return out;
}

function listOrders({ status } = {}) {
  return db.orders.all((o) => !status || o.status === status)
    .sort((a, b) => b.created_at - a.created_at)
    .map((o) => ({
      id: o.id, status: o.status, status_label: orders.ORDER_STATUS_LABEL[o.status], total: o.total, currency: o.currency,
      created_at: o.created_at, buyer: db.users.get(o.buyer_id)?.email, items: o.lines.reduce((a, l) => a + l.qty, 0),
      shops: [...new Set(o.lines.map((l) => db.sellers.get(l.seller_id)?.shop_name))].filter(Boolean),
      destination: `${o.shipping_address.city}, ${o.shipping_address.country}`, test_payment: require('../../payments/stripe').isTestPayment(o)
    }));
}

/** Admin sees cost & margin to judge each product before approving it. */
function listings({ status, page } = {}) {
  const paginated = page !== undefined;
  const filter = (l) => !status || l.status === status;
  const matches = (paginated ? db.listings.peek(filter) : db.listings.all(filter))
    .sort((a, b) => (b.review?.submitted_at || b.created_at) - (a.review?.submitted_at || a.created_at));
  const pageSize = 25;
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const current = Math.min(pages, Math.max(1, Math.floor(Number(page) || 1)));
  const selected = paginated ? matches.slice((current - 1) * pageSize, current * pageSize) : matches;
  const items = selected.map((l) => ({
    ...(paginated ? {
      id: l.id, title: l.title, title_ar: l.title_ar, ar_manual: l.ar_manual, category: l.category,
      status: l.status, source: l.source, source_link: l.source_link, ae_product_id: l.ae_product_id,
      taobao_item_id: l.taobao_item_id, item_type: l.item_type, weight_kg: l.weight_kg,
      created_at: l.created_at, currency: l.currency, review: { submitted_at: l.review?.submitted_at, reason: l.review?.reason },
      own_images: (l.own_images || []).slice(0, 1), images: (l.images || []).slice(0, 1)
    } : l),
    shop: db.sellers.get(l.seller_id)?.shop_name,
    skus: (l.skus || []).map((s) => {
      const variant = paginated ? { props: s.props, price: s.price, stock: s.stock, cost_cny: s.cost_cny } : s;
      const costSale = s.cost_sale !== undefined && s.cost_sale !== null ? s.cost_sale : s.cost_cny !== undefined && s.cost_cny !== null ? s.cost_cny / config.cnyRate : null;
      if (costSale === null) return { ...variant, margin_pct: null };
      return { ...variant, margin_pct: s.price > 0 ? Math.round(((s.price - costSale) / s.price) * 100) : null };
    })
  }));
  return paginated ? { items, page: current, pages, total: matches.length } : items;
}

function users() { return db.users.all().map(publicUser); }

module.exports = { overview, sellers, updateSeller, listOrders, listings, users };
