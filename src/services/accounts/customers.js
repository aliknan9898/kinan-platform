// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Admin → Customer cards: the customer list (search, sort, pages) and one customer's card.
 * Read only. The customer number is the Kinan ID (services/accounts/identity.js), given at the first sign-in: reading never
 * creates one. Balances are always worked out from the wallet entries, exactly as services/storefront/shop.js walletOf() does.
 */
const db = require('../../db');
const { config } = require('../../config');
const { httpError } = require('../../auth');
const shop = require('../storefront/shop');
const { ORDER_STATUS_LABEL } = require('../orders/orders');

const PAGE_SIZE = 50;
const CARD_ORDERS = 20;
const CARD_ENTRIES = 20;
const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
const isCustomer = (u) => Boolean(u) && u.role === 'buyer' && !u.system && u.status !== 'deleted';
const text = (v) => String(v || '').normalize('NFKC').toLowerCase().trim();
const compact = (v) => text(v).replace(/[\s()+-]+/g, '');

/** Spendable balance of every customer in one pass: entries minus what unpaid orders hold. */
function balances() {
  const map = new Map();
  const add = (id, n) => map.set(id, (map.get(id) || 0) + n);
  for (const w of db.wallet.peek()) add(w.user_id, w.amount);
  for (const o of db.orders.peek((x) => x.status === 'pending_payment' && x.wallet_applied > 0 && !x.wallet_debited)) add(o.buyer_id, -money(o.wallet_applied));
  return map;
}

function orderStats() {
  const map = new Map();
  for (const o of db.orders.peek()) {
    const s = map.get(o.buyer_id) || { orders: 0, last_order_at: null };
    s.orders += 1; s.last_order_at = Math.max(s.last_order_at || 0, o.created_at || 0) || null;
    map.set(o.buyer_id, s);
  }
  return map;
}

const base = (u) => ({
  id: u.id, kinan_id: u.kinan_id || null, name: u.name || '', email: u.email || null, phone: u.phone || null,
  country: u.delivery_country || null, status: u.status, created_at: u.created_at || null
});

// Newest / highest first, except names. Equal values keep a fixed order, so a row never shows on two pages.
const SORTS = {
  newest: (a, b) => (b.created_at || 0) - (a.created_at || 0),
  oldest: (a, b) => (a.created_at || 0) - (b.created_at || 0),
  name: (a, b) => (a.name ? 0 : 1) - (b.name ? 0 : 1) || a.name.localeCompare(b.name, ['ar', 'en']),
  balance: (a, b) => b.balance - a.balance,
  orders: (a, b) => b.orders - a.orders,
  last_order: (a, b) => (b.last_order_at || 0) - (a.last_order_at || 0)
};

function matcher(q) {
  const t = text(q).slice(0, 100); if (!t) return () => true;
  const c = compact(t);
  return (u) => text(u.name).includes(t) || text(u.email).includes(t)
    || Boolean(c) && (compact(u.kinan_id).includes(c) || compact(u.phone).includes(c));
}

function list({ q = '', sort = 'newest', page = 1 } = {}) {
  const key = Object.hasOwn(SORTS, sort) ? sort : 'newest';
  const bal = balances(); const stats = orderStats(); const match = matcher(q);
  const rows = db.users.peek((u) => isCustomer(u) && match(u))
    .map((u) => ({ ...base(u), balance: money(bal.get(u.id)), ...(stats.get(u.id) || { orders: 0, last_order_at: null }) }))
    .sort((a, b) => SORTS[key](a, b) || (a.id < b.id ? -1 : 1));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(pages, Math.max(1, Math.floor(Number(page) || 1)));
  return { currency: config.currency, total: rows.length, page: current, pages, sort: key, items: rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE) };
}

/** One customer: details, wallet, latest orders and saved addresses. Never the password, sign-in ids or card data. */
function card(id) {
  const u = db.users.get(id);
  if (!isCustomer(u)) throw httpError(404, 'Customer not found');
  const w = shop.walletOf(u.id);
  const orders = db.orders.peek((o) => o.buyer_id === u.id).sort((a, b) => b.created_at - a.created_at);
  return {
    ...base(u),
    wallet: { currency: w.currency, balance: w.balance, reserved: w.reserved,
      entries: w.entries.slice(0, CARD_ENTRIES).map((e) => ({ id: e.id, amount: e.amount, currency: e.currency, reason: e.reason, created_at: e.created_at })) },
    orders_total: orders.length,
    orders: orders.slice(0, CARD_ORDERS).map((o) => ({ id: o.id, status: o.status, status_label: ORDER_STATUS_LABEL[o.status] || o.status, total: o.total, currency: o.currency, created_at: o.created_at })),
    addresses: (u.addresses || []).map((a) => ({ label: a.label || '', name: a.name, phone: a.phone, line1: a.line1, line2: a.line2 || '', city: a.city, state: a.state || '', postal_code: a.postal_code || '', country_code: a.country_code, selected: a.id === u.address_selected }))
  };
}

module.exports = { list, card };
