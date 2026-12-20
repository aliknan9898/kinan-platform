// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

import 'fake_http.dart';

const _sections = [
  ('overview', false),
  ('notifications', false),
  ('tasks', false),
  ('exceptions', false),
  ('orders', false),
  ('procurement', true),
  ('cancellations', true),
  ('returns', true),
  ('requests', false),
  ('reviews', false),
  ('listings', false),
  ('sellers', false),
  ('users', false),
  ('wallets', true),
  ('payouts', true),
  ('reports', true),
  ('coupons', true),
  ('deals', false),
  ('delivery-audit', false),
  ('activity', false),
];

/// The owner as `/api/me` shows them (server: `owner: true`, Manage everywhere).
Map<String, dynamic> owner() => {
  'id': 'o1',
  'email': 'owner@example.test',
  'name': 'Owner',
  'role': 'admin',
  'owner': true,
  'access': {for (final s in _sections) s.$1: 'manage'},
};

/// An employee with per-section grants.
Map<String, dynamic> employee({Map<String, String> access = const {'orders': 'view'}, String status = 'active'}) => {
  'id': 'e1',
  'email': 'emp@example.test',
  'name': 'Sara',
  'role': 'operator',
  'status': status,
  'access': access,
};

Map<String, dynamic> customer() => {'id': 'c1', 'email': 'buyer@example.test', 'name': 'Buyer', 'role': 'customer'};

Map<String, dynamic> overview() => {
  'currency': 'gbp',
  'kpis': {'revenue_30d': 12400.5, 'revenue_prev_30d': 11034.0, 'orders_30d': 321, 'active_sellers': 14, 'listings_pending': 3},
  'by_status': {'paid': 5, 'shipped': 2, 'delivered': 40, 'cancelled': 1},
  'daily': [
    for (var i = 0; i < 14; i++) {'date': '2026-12-${(i + 1).toString().padLeft(2, '0')}', 'revenue': 100.0 * i},
  ],
  'alerts': [
    {'kind': 'listing', 'id': 'p1', 'text': 'Product waiting for review'},
  ],
  'alerts_total': 1,
};

List<Map<String, dynamic>> catalogue() => [
  for (final s in _sections) {'id': s.$1, 'key': s.$1, 'label': s.$1, 'label_ar': s.$1, 'money': s.$2, 'can_manage': true},
];

/// [me] is who signs in; [extra] answers first (return null to fall through).
ResponseBody Function(RequestOptions, int) backend({Map<String, dynamic>? me, ResponseBody? Function(RequestOptions o)? extra}) => (o, _) {
  final hit = extra?.call(o);
  if (hit != null) return hit;
  final user = me ?? owner();
  return switch ((o.method, o.uri.path)) {
    ('POST', '/api/auth/login') => json(200, {'token': 'tok-1', 'user': user}),
    ('POST', '/api/auth/logout') => json(200, {'ok': true}),
    ('GET', '/api/me') => json(200, {'user': user}),
    ('POST', '/api/admin/team/presence') => json(200, {'ok': true}),
    ('GET', '/api/admin/overview') => json(200, overview()),
    ('GET', '/api/admin/team') => json(200, [
      {...employee(), 'online': true, 'last_seen': 1766200000000},
    ]),
    ('GET', '/api/admin/staff-access') => json(200, catalogue()),
    ('GET', '/api/admin/team/e1/activity') => json(200, [
      {'at': 1766200000000, 'method': 'PATCH', 'path': '/api/admin/orders/o1', 'status': 200, 'ip': '10.0.0.1'},
    ]),
    _ => json(404, {'error': 'not found (test)'}),
  };
};
