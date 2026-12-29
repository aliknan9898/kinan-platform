// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Customers: checkout, orders, cards, wallet, gift cards, wishlist, reviews, addresses, points, and buy-for-me requests. */
const db = require('../db');
const auth = require('../auth');
const orders = require('../services/orders');
const warehouse = require('../services/warehouse');
const shopSvc = require('../services/shop');
const moneySvc = require('../services/money');
const shipping = require('../services/shipping');
const stripe = require('../payments/stripe');
const growth = require('../services/growth');
const messages = require('../services/messages');
const { httpError } = auth;
const libya = require('../services/libya');
const { r, BUYER } = require('../http/router');
const { readJson, sendImage } = require('../http/respond');
const { throttleLight, clientIp, throttle, recordFailure } = require('../http/request');

r('GET', '/api/buyer/shops/:id/review', BUYER, async ({ params, user }) => shopSvc.reviewAccess(params.id, user.id));
r('POST', '/api/buyer/shops/:id/review', BUYER, async ({ req, params, user }) => {
  throttleLight(req);
  return shopSvc.addShopReview(params.id, user, await readJson(req));
});
r('GET', '/api/buyer/catalogue-subscription', BUYER, async ({ user }) => ({
  enabled: db.users.get(user.id)?.weekly_catalogue === true
}));
r('PUT', '/api/buyer/catalogue-subscription', BUYER, async ({ req, user }) => {
  const { enabled, lang } = await readJson(req);
  if (typeof enabled !== 'boolean') throw httpError(400, 'Choose whether to receive the weekly catalogue');
  if (user.owner && db.users.get(user.id)?.role !== 'buyer') throw httpError(403, 'A customer account is required');
  db.users.update(user.id, { weekly_catalogue: enabled, weekly_catalogue_lang: lang === 'ar' ? 'ar' : 'en' });
  await db.flush();
  return { enabled };
});
// Idempotency-Key (optional, sent by the apps): the same key from the same customer returns the same order instead of a new one,
// so a double tap or a retry after a dropped connection never creates (and charges) two orders. Kept 24 hours.
const checkoutsInFlight = new Map();
r('POST', '/api/buyer/checkout', BUYER, async ({ req, user }) => {
  const body = await readJson(req);
  const key = String(req.headers['idempotency-key'] || '').trim();
  // the order is saved before the customer gets its payment details: a restart can no longer lose an order Stripe knows about
  if (!key) { const o = await orders.checkout(user, body); await db.flush(); return orders.buyerView(o); }
  if (!/^[A-Za-z0-9_-]{8,100}$/.test(key)) throw httpError(400, 'Invalid Idempotency-Key');
  const crypto = require('crypto');
  const keyHash = crypto.createHash('sha256').update(`${user.id}|${key}`).digest('hex');
  const bodyHash = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');
  const replay = () => {
    const t = db.tokens.find((x) => x.kind === 'idem' && x.token_hash === keyHash && x.expires_at > Date.now());
    if (!t) {
      // the order saves the key too: found even if the token was not written (restart between the two)
      const o = db.orders.find((x) => x.idem_key_hash === keyHash && x.buyer_id === user.id && Date.now() - x.created_at < 24 * 3600e3);
      if (o && o.idem_body_hash && o.idem_body_hash !== bodyHash) throw httpError(409, 'This Idempotency-Key was already used for a different checkout');
      return o ? orders.buyerView(o) : null;
    }
    if (t.body_hash !== bodyHash) throw httpError(409, 'This Idempotency-Key was already used for a different checkout');
    const o = db.orders.get(t.order_id);
    return o && o.buyer_id === user.id ? orders.buyerView(o) : null;
  };
  const prior = replay(); if (prior) return prior;
  if (checkoutsInFlight.has(keyHash)) { await checkoutsInFlight.get(keyHash).catch(() => null); const again = replay(); if (again) return again; }
  const run = orders.checkout(user, body, { idem_key_hash: keyHash, idem_body_hash: bodyHash });
  checkoutsInFlight.set(keyHash, run);
  try {
    const o = await run;
    db.tokens.insert({ kind: 'idem', token_hash: keyHash, body_hash: bodyHash, user_id: user.id, order_id: o.id, expires_at: Date.now() + 24 * 3600e3 });
    await db.flush();
    return orders.buyerView(o);
  } finally { checkoutsInFlight.delete(keyHash); }
});
/** Orders the customer removed from their own list: finished ones only. The order record itself is kept (law, returns, support). */
const BUYER_HIDEABLE = new Set(['delivered', 'cancelled', 'refunded']);
const buyerHidden = (userId) => new Set(db.users.get(userId)?.hidden_orders || []);
r('GET', '/api/buyer/orders', BUYER, async ({ user }) => {
  const hidden = buyerHidden(user.id);
  return db.orders.all((o) => o.buyer_id === user.id && !hidden.has(o.id)).sort((a, b) => b.created_at - a.created_at).map(orders.buyerView);
});
r('POST', '/api/buyer/orders/hide', BUYER, async ({ req, user }) => {
  const ids = [...new Set((await readJson(req)).ids || [])].filter((id) => typeof id === 'string');
  if (!ids.length || ids.length > 200) throw httpError(400, 'Choose between 1 and 200 orders');
  for (const id of ids) {
    const o = db.orders.get(id); if (!o || o.buyer_id !== user.id) throw httpError(404, 'Not found');
    if (!BUYER_HIDEABLE.has(o.status)) throw httpError(409, 'Only delivered or cancelled orders can be deleted from your list');
    if (db.returns.all((x) => x.order_id === o.id).some((x) => ['requested', 'approved'].includes(x.status))) throw httpError(409, 'This order has an open return — it stays in your list until the return is finished');
  }
  db.users.update(user.id, (u) => ({ ...u, hidden_orders: [...new Set([...(u.hidden_orders || []), ...ids])].slice(-5000) }));
  return { hidden: ids.length };
});
r('GET', '/api/buyer/orders/:id', BUYER, async ({ user, params }) => {
  // By its id, or by the order number of the emails (/orders/<number>): only among the buyer's own orders
  let o = db.orders.get(params.id) || (/^[\w-]{8}$/.test(params.id) && db.orders.find((x) => x.buyer_id === user.id && x.id.slice(-8).toUpperCase() === params.id.toUpperCase()));
  if (!o || o.buyer_id !== user.id) throw httpError(404, 'Not found');
  o = await require('../services/tracking').freshen(o.id); // the latest steps of the parcel when the customer opens it
  return { ...orders.buyerView(o), returns: db.returns.all((r) => r.order_id === o.id).map(moneySvc.buyerReturnView), return_days: moneySvc.RETURN_DAYS };
});
r('POST', '/api/buyer/orders/:id/cancel', BUYER, async ({ user, params }) => {
  const o = db.orders.get(params.id); if (!o || o.buyer_id !== user.id) throw httpError(404, 'Not found');
  if (!['pending_payment', 'paid'].includes(o.status)) throw httpError(409, 'Order processing has started — please contact support');
  return orders.buyerView(await orders.cancelOrder(o.id, user.id));
});
r('POST', '/api/buyer/orders/:id/returns', BUYER, async ({ req, user, params }) => moneySvc.buyerReturnView(moneySvc.requestReturn(user, params.id, await readJson(req))));
r('POST', '/api/buyer/orders/:id/demo-pay', BUYER, async ({ user, params }) => {
  if (!stripe.demoMode()) throw httpError(403, 'Demo payment is disabled');
  const o = db.orders.get(params.id); if (!o || o.buyer_id !== user.id) throw httpError(404, 'Not found');
  return orders.buyerView(await orders.markPaid(o.id, { provider: 'demo', intent_id: o.payment?.intent_id }));
});

r('GET', '/api/buyer/cards', BUYER, async ({ user }) => stripe.listCards(user));
r('POST', '/api/buyer/cards/setup', BUYER, async ({ req, user }) => { throttleLight(req); return stripe.cardSetup(user); });
r('DELETE', '/api/buyer/cards/:id', BUYER, async ({ user, params }) => stripe.removeCard(user, params.id));
r('POST', '/api/buyer/orders/:id/card-payment', BUYER, async ({ user, params }) => {
  const out = await orders.cardPayment(params.id, user);
  return out.paid ? { paid: true } : { client_secret: out.client_secret };
});
r('POST', '/api/buyer/orders/:id/confirm-card', BUYER, async ({ user, params }) => orders.buyerView(await orders.confirmCard(params.id, user)));
r('POST', '/api/buyer/orders/:id/apply-wallet', BUYER, async ({ user, params }) => orders.buyerView(await orders.applyWallet(params.id, user)));
r('POST', '/api/buyer/orders/:id/remove-wallet', BUYER, async ({ user, params }) => orders.buyerView(orders.removeWallet(params.id, user)));
r('GET', '/api/buyer/giftcards', BUYER, async ({ user }) => require('../services/giftcards').mine(user));
r('POST', '/api/buyer/giftcards', BUYER, async ({ req, user }) => require('../services/giftcards').create(user, await readJson(req)));
r('POST', '/api/buyer/giftcards/redeem', BUYER, async ({ req, user }) => require('../services/giftcards').redeem(user, (await readJson(req)).code));
r('POST', '/api/buyer/giftcards/:id/confirm', BUYER, async ({ user, params }) => require('../services/giftcards').confirm(user, params.id));
r('POST', '/api/buyer/orders/:id/pay-wallet', BUYER, async ({ user, params }) => orders.buyerView(await orders.payWithWallet(params.id, user)));
r('POST', '/api/buyer/orders/:id/pay-shipping-due', BUYER, async ({ user, params }) => {
  const o = db.orders.get(params.id); if (!o || o.buyer_id !== user.id) throw httpError(404, 'Not found');
  return orders.buyerView(shipping.payShippingDue(o, user));
});
r('GET', '/api/buyer/orders/:id/qc/:n', BUYER, async ({ user, params, res, url }) => { const o = db.orders.get(params.id); if (!o || o.buyer_id !== user.id || (o.qc_requested && url.searchParams.get('v') !== String(o.qc_at))) throw httpError(404, 'Not found'); return sendImage(res, warehouse.qcPhoto(o, params.n)); });
r('POST', '/api/buyer/orders/:id/qc', BUYER, async ({ req, user, params }) => { const body = await readJson(req); const o = db.orders.get(params.id); if (!o) throw httpError(404, 'Not found'); return orders.buyerView(warehouse.qcDecision(o, user, body)); });
r('POST', '/api/buyer/ship-stored', BUYER, async ({ user }) => warehouse.releaseStored(user));
r('GET', '/api/buyer/my-code', BUYER, async ({ user }) => growth.savedCode(user));
r('PUT', '/api/buyer/my-code', BUYER, async ({ req, user }) => { throttleLight(req); return growth.saveCode(user, (await readJson(req)).code); });
r('DELETE', '/api/buyer/my-code', BUYER, async ({ user }) => growth.dropCode(user));
r('POST', '/api/buyer/coupon', BUYER, async ({ req, user }) => { throttleLight(req); const b = await readJson(req); 
  // With the cart and the country, the discount is the one checkout will give (supplier-shipped products never go under their cost)
  const country = require('../countries').countryCode(b.country_code) || null;
  return growth.couponFor(b.code, user, Number(b.subtotal) || 0, Array.isArray(b.items) ? { country, lines: require('../services/couponFloor').linesOf(b.items, country, b.currency) } : null); });
r('GET', '/api/buyer/referral', BUYER, async ({ user }) => growth.referralInfo(db.users.get(user.id)));
r('GET', '/api/buyer/wishlist', BUYER, async ({ user }) => growth.wishlist(user));
r('POST', '/api/buyer/wishlist/:id', BUYER, async ({ user, params }) => growth.save(user, params.id));
// Following shops (the "+" on a reel's shop picture)
r('GET', '/api/buyer/follows', BUYER, async ({ user }) => require('../services/follows').following(user));
r('POST', '/api/buyer/follows/:id', BUYER, async ({ user, params }) => require('../services/follows').follow(user, params.id));
r('DELETE', '/api/buyer/follows/:id', BUYER, async ({ user, params }) => require('../services/follows').unfollow(user, params.id));
r('DELETE', '/api/buyer/wishlist/:id', BUYER, async ({ user, params }) => growth.unsave(user, params.id));
r('GET', '/api/buyer/wishlist/:id', BUYER, async ({ user, params }) => ({ saved: growth.isSaved(user, params.id) }));
r('POST', '/api/buyer/orders/:id/reviews', BUYER, async ({ req, user, params }) => { const r = growth.addReview(db.users.get(user.id), params.id, await readJson(req)); return { ...growth.publicReview(r), points: r.points || 0 }; });
r('GET', '/api/buyer/reviews', BUYER, async ({ user }) => db.reviews.all((x) => x.user_id === user.id && x.kind !== 'shop').map((x) => ({ order_id: x.order_id, listing_id: x.listing_id, rating: x.rating, status: x.status || 'published', ...(x.status === 'rejected' && x.reject_reason ? { reason: x.reject_reason } : {}) })));
r('PUT', '/api/buyer/cart', BUYER, async ({ req, user }) => growth.saveCart(user, (await readJson(req)).items));
r('GET', '/api/buyer/orders/:id/messages', BUYER, async ({ user, params }) => { const o = db.orders.get(params.id); if (!o || o.buyer_id !== user.id) throw httpError(404, 'Not found'); return { shops: [...new Set(o.lines.map((l) => l.seller_id))].map((id) => db.sellers.get(id)).filter((s) => s && !s.system).map((s) => ({ id: s.id, name: s.shop_name })), messages: messages.threadsFor(o, { role: 'buyer' }) }; });
r('POST', '/api/buyer/orders/:id/messages', BUYER, async ({ req, user, params }) => { const o = db.orders.get(params.id); if (!o || o.buyer_id !== user.id) throw httpError(404, 'Not found'); return messages.post(o, { role: 'buyer', user: db.users.get(user.id) }, await readJson(req)); });
// Address book: several delivery addresses, one chosen for shipping
const cleanAddr = (a = {}) => {
  const t = (v, n) => String(v ?? '').trim().slice(0, n);
  const o = { id: /^adr_[a-z0-9]{6,20}$/.test(a.id) ? a.id : `adr_${require('crypto').randomBytes(6).toString('hex')}`, label: t(a.label, 40), name: t(a.name, 100), phone: t(a.phone, 30), country_code: t(a.country_code, 2).toUpperCase(), city: t(a.city, 80), line1: t(a.line1, 200), line2: t(a.line2, 200), postal_code: t(a.postal_code, 20), state: t(a.state, 80), ...(t(a.short_address, 12) ? { short_address: t(a.short_address, 12) } : {}) };
  if (!o.name || !o.phone || !o.city || !o.line1 || !/^[A-Z]{2}$/.test(o.country_code)) throw httpError(400, 'Each address needs a name, phone, country, city and street');
  return o;
};
r('GET', '/api/buyer/addresses', BUYER, async ({ user }) => { const u = db.users.get(user.id); return { addresses: u.addresses || [], selected: u.address_selected || null }; });
r('PUT', '/api/buyer/addresses', BUYER, async ({ req, user }) => {
  const b = await readJson(req); const list = (Array.isArray(b.addresses) ? b.addresses : []).slice(0, 10).map(cleanAddr);
  const selected = list.some((a) => a.id === b.selected) ? b.selected : list[0]?.id || null;
  db.users.update(user.id, { addresses: list, address_selected: selected });
  return { addresses: list, selected };
});
r('GET', '/api/buyer/points', BUYER, async ({ user }) => require('../services/points').info(user.id));
r('POST', '/api/buyer/points/redeem', BUYER, async ({ req, user }) => { throttleLight(req); return require('../services/points').redeem(user.id, (await readJson(req)).points); });
r('GET', '/api/buyer/wallet', BUYER, async ({ user }) => shopSvc.walletOf(user.id));
r('POST', '/api/buyforme/parse', null, async ({ req }) => { throttleLight(req); const b = await readJson(req); return require('../services/buyforme').parse(b.text || b.link); });
r('POST', '/api/buyforme/estimate', null, async ({ req }) => { throttleLight(req); return require('../services/buyforme').estimate(await readJson(req)); });
r('POST', '/api/buyer/requests/:id/accept', BUYER, async ({ user, params }) => require('../services/buyforme').accept(user, params.id));
r('GET', '/api/buyer/requests', BUYER, async ({ user }) => db.requests.all((x) => x.buyer_id === user.id).sort((a, b) => b.created_at - a.created_at).map(shopSvc.buyerRequestView));
r('POST', '/api/buyer/requests', BUYER, async ({ req, user }) => shopSvc.buyerRequestView(shopSvc.createRequest(user, await readJson(req))));

// Account self-service (Kinan Shop site and apps)
r('PATCH', '/api/buyer/profile', BUYER, async ({ req, user }) => require('../services/account').updateProfile(user, await readJson(req)));
r('POST', '/api/buyer/password', BUYER, async ({ req, user }) => {
  throttle(clientIp(req));
  try { return require('../services/account').changePassword(user, await readJson(req), auth.tokenFromRequest(req)); } catch (e) { if (e.status === 401) recordFailure(clientIp(req)); throw e; }
});
r('GET', '/api/buyer/account/delete', BUYER, async ({ user }) => { const out = require('../services/account').deletionCheck(user); return libya.openOrdersOf(user.id) ? { ...out, can_delete: false, open_libya_orders: true } : out; });
r('POST', '/api/buyer/account/delete', BUYER, async ({ req, res, user }) => {
  throttle(clientIp(req));
  if (libya.openOrdersOf(user.id)) throw Object.assign(httpError(409, 'You have a Libya order on the way. You can delete the account once it is delivered or cancelled.'), { code: 'open_orders' });
  let out; try { out = await require('../services/account').deleteAccount(user, await readJson(req), auth.tokenFromRequest(req)); } catch (e) { if (e.status === 401) recordFailure(clientIp(req)); throw e; }
  res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
  return out;
});
// The cart saved on the server (PUT /api/buyer/cart), to restore it on another phone; check it with /api/catalog/lines before showing prices
r('GET', '/api/buyer/cart', BUYER, async ({ user }) => { const c = db.carts.get(`crt_${user.id}`); return { items: require('../services/publicIds').itemsOut(c?.items || []), changed_at: c?.changed_at || null }; });
