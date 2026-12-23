// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/*
 * Per-employee access to Admin sections (role `operator`).
 *
 * The owner grants each employee, section by section, either `view` (read the section) or `manage` (read and act).
 * Nothing is granted by default. Every grant names the exact API routes it opens, as registered in src/server.js
 * (method + pattern), so a grant can never reach a route that is not listed here. Owner-only routes (team, pricing
 * studio, backups, keys, settings…) are not in this catalogue and stay closed to every employee.
 *
 * Sections flagged `money` move or reveal money; Admin shows them with a warning before granting.
 */

const A = '/api/admin';
const ORDER_READ = [['GET', `${A}/orders`], ['GET', `${A}/orders/:id`], ['GET', `${A}/orders/:id/qc/:n`]];

const SECTIONS = [
  { id: 'overview', key: 'overview', tab: 'overview', label: 'Overview', label_ar: 'نظرة عامة',
    view: [['GET', `${A}/overview`], ['GET', `${A}/live`]], manage: [] },
  { id: 'notifications', key: 'notifications', tab: 'notifications', label: 'Notifications', label_ar: 'الإشعارات',
    view: [['GET', `${A}/notifications`], ['GET', `${A}/notifications/summary`]],
    manage: [['POST', `${A}/notifications/read-all`], ['POST', `${A}/notifications/:id/read`]] },
  { id: 'tasks', key: 'tasks', tab: 'tasks', label: 'Tasks', label_ar: 'المهام',
    view: [['GET', `${A}/tasks`]], manage: [['POST', `${A}/tasks`], ['PATCH', `${A}/tasks/:id`], ['DELETE', `${A}/tasks/:id`]] },
  { id: 'exceptions', key: 'exceptions', tab: 'exceptions', label: 'Exceptions', label_ar: 'الاستثناءات',
    view: [['GET', `${A}/exceptions`]], manage: [['POST', `${A}/exceptions/assign`]] },
  { id: 'orders', key: 'orders', tab: 'orders', label: 'Orders', label_ar: 'الطلبات',
    view: [...ORDER_READ, ['GET', `${A}/orders/:id/messages`]],
    manage: [['POST', `${A}/orders/:id/sync`], ['POST', `${A}/orders/:id/qc-resolved`], ['POST', `${A}/orders/:id/messages`]] },
  { id: 'procurement', key: 'buying_orders_from_suppliers', tab: 'orders', label: 'Buying orders from suppliers', label_ar: 'شراء الطلبات من الموردين', money: true,
    view: ORDER_READ,
    manage: [['POST', `${A}/orders/:id/procure`], ['POST', `${A}/orders/:id/pay-taobao`], ['POST', `${A}/orders/:id/manual-bought`],
      ['POST', `${A}/orders/:id/aliexpress`], ['POST', `${A}/orders/:id/nss`]] },
  { id: 'cancellations', key: 'cancel_and_refund_orders', tab: 'orders', label: 'Cancel and refund orders', label_ar: 'إلغاء واسترداد الطلبات', money: true,
    view: ORDER_READ, manage: [['POST', `${A}/orders/:id/cancel`]] },
  { id: 'returns', key: 'returns', tab: 'returns', label: 'Returns', label_ar: 'المرتجعات', money: true,
    view: [['GET', `${A}/returns`], ['GET', `${A}/rma`]], manage: [['POST', `${A}/returns/:id`], ['POST', `${A}/rma/:id/decide`]] },
  { id: 'requests', key: 'item_requests', tab: 'requests', label: 'Item requests', label_ar: 'طلبات توفير المنتجات',
    view: [['GET', `${A}/requests`]], manage: [['PATCH', `${A}/requests/:id`]] },
  { id: 'reviews', key: 'reviews', tab: 'reviews', label: 'Reviews', label_ar: 'التقييمات',
    view: [['GET', `${A}/reviews`], ['GET', `${A}/reviews/:id/photo/:n`]], manage: [['PATCH', `${A}/reviews/:id`]] },
  { id: 'listings', key: 'product_review', tab: 'listings', label: 'Product review', label_ar: 'مراجعة المنتجات',
    view: [['GET', `${A}/listings`]],
    manage: [['POST', `${A}/listings/bulk`], ['POST', `${A}/listings/:id/approve`], ['POST', `${A}/listings/:id/reject`],
      ['POST', `${A}/listings/:id/ai-review`], ['POST', `${A}/listings/:id/ai-undo`]] },
  { id: 'sellers', key: 'sellers_and_identity_checks', tab: 'sellers', label: 'Sellers and identity checks', label_ar: 'البائعون والتحقق من الهوية',
    view: [['GET', `${A}/sellers`], ['GET', `${A}/sellers/:id/verification`], ['GET', `${A}/sellers/:id/verification/:kind`]],
    manage: [['POST', `${A}/sellers/:id/verification`], ['PATCH', `${A}/sellers/:id`]] },
  { id: 'users', key: 'users_list', tab: 'users', label: 'Users list', label_ar: 'قائمة المستخدمين',
    view: [['GET', `${A}/users`]], manage: [] },
  { id: 'wallets', key: 'customer_wallets', tab: 'users', label: 'Customer wallets', label_ar: 'محافظ العملاء', money: true,
    view: [['GET', `${A}/wallet/:id`]], manage: [['POST', `${A}/wallet/:id`]] },
  { id: 'payouts', key: 'seller_withdrawals', tab: 'payouts', label: 'Seller withdrawals', label_ar: 'سحوبات البائعين', money: true,
    view: [['GET', `${A}/payouts`], ['GET', `${A}/payout-methods`]],
    manage: [['POST', `${A}/payouts/:id`], ['POST', `${A}/payouts/:id/send`], ['POST', `${A}/payout-methods/:sid/:id`],
      ['POST', `${A}/payout-methods/:sid/:id/send-test`]] },
  { id: 'reports', key: 'reports_and_ledger', tab: 'reports', label: 'Reports and ledger', label_ar: 'التقارير والسجل المالي', money: true,
    view: [['GET', `${A}/reports`], ['GET', `${A}/reports/orders.csv`], ['GET', `${A}/ledger`]], manage: [] },
  { id: 'coupons', key: 'discount_codes', tab: 'coupons', label: 'Discount codes', label_ar: 'أكواد الخصم', money: true,
    view: [['GET', `${A}/coupons`], ['GET', `${A}/welcome-code`]], manage: [['PUT', `${A}/welcome-code`], ['POST', `${A}/coupons`], ['PATCH', `${A}/coupons/:id`]] },
  { id: 'deals', key: 'deals_and_campaigns', tab: 'deals', label: 'Deals and campaigns', label_ar: 'العروض والحملات',
    view: [['GET', `${A}/deals`]],
    manage: [['PUT', `${A}/deals/settings`], ['POST', `${A}/deals/refresh`], ['POST', `${A}/deals/items`], ['DELETE', `${A}/deals/items/:id`],
      ['POST', `${A}/campaigns`], ['DELETE', `${A}/campaigns/:id`]] },
  { id: 'delivery-audit', key: 'delivery_audit', tab: 'delivery-audit', label: 'Delivery audit', label_ar: 'تدقيق التوصيل',
    view: [['GET', `${A}/delivery-audit`]], manage: [['POST', `${A}/delivery-audit`]] },
  { id: 'activity', key: 'customer_seller_activity_log', tab: 'activity', label: 'Customer and seller activity log', label_ar: 'سجل نشاط العملاء والبائعين',
    view: [['GET', `${A}/activity`]], manage: [] }
];

const BY_ID = new Map(SECTIONS.map((s) => [s.id, s]));
const LEVELS = ['view', 'manage'];

/** Keep only known sections and levels; `manage` on a section with nothing to manage becomes `view`. */
function sanitize(input) {
  const out = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  for (const [id, level] of Object.entries(input)) {
    const s = BY_ID.get(id);
    if (!s || !LEVELS.includes(level)) continue;
    out[id] = level === 'manage' && !s.manage.length ? 'view' : level;
  }
  return out;
}

/** The section grants of a stored user record (never from the session, so a change applies at once). */
const grantsOf = (record) => (record && record.role === 'operator' && record.status === 'active' ? sanitize(record.access) : {});

/** The section that opens this exact route for this user, or null. */
function grantFor(record, method, pattern) {
  const grants = grantsOf(record);
  for (const [id, level] of Object.entries(grants)) {
    const s = BY_ID.get(id);
    const routes = level === 'manage' ? s.view.concat(s.manage) : s.view;
    if (routes.some(([m, p]) => m === method && p === pattern)) return id;
  }
  return null;
}

/** Admin tabs this user may open because of their grants. */
const tabsOf = (record) => [...new Set(Object.keys(grantsOf(record)).map((id) => BY_ID.get(id).tab))];

/** The catalogue as Admin shows it to the owner. */
// `key` is the section's name in design/tokens/kinan-design-tokens.json; `id` is what stored grants use.
const catalogue = () => SECTIONS.map(({ id, key, label, label_ar, money, manage }) => ({ id, key, label, label_ar, money: Boolean(money), can_manage: manage.length > 0 }));

/** The owner: Manage on all 20 sections (informational for the apps — the server lets the owner through everywhere). */
const ownerGrants = () => Object.fromEntries(SECTIONS.map((s) => [s.id, 'manage']));

module.exports = { SECTIONS, sanitize, grantsOf, grantFor, tabsOf, catalogue, ownerGrants };
