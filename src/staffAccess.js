'use strict';
const { permissions20Sections: sections } = require('../design/KINAN_DESIGN_TOKENS.json');
const { httpError } = require('./auth');

// Only explicitly reviewed route patterns are delegable. Legacy staff keep their existing gates.
const policies = new Map();
function allow(index, ...paths) {
  for (const path of paths) policies.set('/api/admin/' + path, sections[index - 1].key);
}
allow(1, 'overview');
allow(2, 'notifications', 'notifications/summary', 'notifications/:id/read', 'notifications/read-all');
allow(3, 'tasks', 'tasks/:id');
allow(4, 'exceptions', 'exceptions/assign');
allow(5, 'orders', 'orders/:id', 'orders/:id/sync', 'orders/:id/messages', 'orders/:id/qc-resolved');
allow(6, 'orders/:id/procure', 'orders/:id/pay-taobao', 'orders/:id/manual-bought');
allow(7, 'orders/:id/cancel');
allow(8, 'returns', 'returns/:id');
allow(9, 'requests', 'requests/:id');
allow(10, 'reviews', 'reviews/:id', 'reviews/:id/photo/:n');
allow(11, 'listings', 'listings/:id/approve', 'listings/:id/reject');
allow(12, 'sellers', 'sellers/:id', 'sellers/:id/verification', 'sellers/:id/verification/:kind');
allow(13, 'users');
allow(14, 'wallets', 'wallet/:id');
allow(15, 'payouts', 'payouts/:id');
allow(16, 'reports', 'reports/orders.csv');
allow(17, 'coupons', 'coupons/:id');
allow(18, 'deals', 'deals/settings', 'deals/refresh', 'deals/items', 'deals/items/:id', 'campaigns', 'campaigns/:id');
allow(19, 'delivery-audit');
allow(20, 'activity');

function validate(input) {
  if (input === undefined) return undefined;
  if (!input || Array.isArray(input) || typeof input !== 'object' ||
      Object.entries(input).some(([key, value]) => !sections.some(s => s.key === key) ||
        !['none', 'view', 'manage'].includes(value))) throw httpError(400, 'Invalid staff access');
  return Object.fromEntries(sections.map(({ key }) => [key, input[key] || 'none']));
}

function delegates(user, route) {
  const key = policies.get(route.pattern);
  if (!key || user?.role !== 'operator' || user.owner) return false;
  const level = user.access?.[key];
  if (level !== 'manage' && !(level === 'view' && route.method === 'GET')) {
    throw httpError(403, 'You do not have access to this section');
  }
  return true;
}
module.exports = { sections, validate, delegates };
