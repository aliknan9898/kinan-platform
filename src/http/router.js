// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** The route table and the roles routes can require. Files in src/routes add to it with r(method, pattern, roles, handler). */
const { httpError } = require('../auth');

// [method, pattern, roles (null = public), handler({req,res,params,url,user,seller,body})]
const routes = [];
const STREAMING = Symbol('streaming');
const r = (method, pattern, roles, handler) => routes.push({ method, pattern, re: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[A-Za-z0-9_-]{1,80})')}$`), roles, handler });
const ADMIN = ['admin']; const SELLER = ['seller']; const BUYER = ['buyer']; const WH = ['warehouse', 'admin'];
// Staff roles: who may use which part of the admin dashboard
const STAFF = ['admin', 'procurement', 'finance', 'support'];       // overview + read orders
const PROC = ['admin', 'procurement'];                             // buying on Taobao / AliExpress
const SELLER_OR_STAFF = ['seller', ...STAFF];                       // CJ catalog search
const FIN = ['admin', 'finance'];                                  // money: withdrawals, refunds, wallets, reports
const CARE = ['admin', 'support', 'procurement'];                  // item requests
const PEOPLE = ['admin', 'finance', 'support'];                    // users list
const OPERATOR = ['admin', 'operator'];
const requireOwner = (user) => {
  if (!user.owner) throw httpError(403, 'Only the project owner can access this');
};
// Libya Admin: every route is scoped to Libya data; libya.need() checks the function (catalog, stock, orders, coverage, finance)
const LYR = ['admin', 'procurement', 'warehouse', 'support', 'finance', 'ly_staff'];

module.exports = { routes, STREAMING, r, ADMIN, SELLER, BUYER, WH, STAFF, PROC, SELLER_OR_STAFF, FIN, CARE, PEOPLE, OPERATOR, requireOwner, LYR };
