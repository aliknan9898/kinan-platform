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

Map<String, dynamic> order({String id = 'ord-abc12345', String status = 'paid'}) => {
  'id': id,
  'status': status,
  'status_label': status == 'attention' ? 'Needs attention' : 'Paid',
  'total': 49.9,
  'currency': 'gbp',
  'created_at': 1766200000000,
  'buyer': 'buyer@example.test',
  'items': 2,
  'shops': ['Kinan Store'],
  'destination': 'London, GB',
  'test_payment': false,
};

Map<String, dynamic> orderDetail() => {
  ...order(),
  'subtotal': 44.9,
  'shipping_fee': 5,
  'shipping_address': {'name': 'Test Buyer', 'city': 'London', 'country': 'GB'},
  'lines': [
    {'title': 'Lamp', 'props': 'White', 'qty': 2, 'price': 22.45},
  ],
  'sub_orders': [
    {'shop': 'Kinan Store', 'status_label': 'Bought'},
  ],
  'timeline': [
    {'at': 1766200000000, 'event': 'created'},
    {'at': 1766200600000, 'event': 'paid'},
  ],
};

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
    ('GET', '/api/admin/orders') => json(200, [order(), order(id: 'ord-def67890', status: 'attention')]),
    ('GET', '/api/admin/orders/ord-abc12345') => json(200, orderDetail()),
    ('GET', '/api/admin/notifications') => json(200, {
      'items': [
        {
          'id': 'n1',
          'type': 'order',
          'priority': 'critical',
          'title': 'Payment failed',
          'message': 'Order #A1',
          'is_read': false,
          'count': 1,
          'created_at': 1766200000000,
        },
        {
          'id': 'n2',
          'type': 'system',
          'priority': 'info',
          'title': 'Backup done',
          'message': '',
          'is_read': true,
          'count': 1,
          'created_at': 1766100000000,
        },
      ],
      'counts': {'unread': 1},
    }),
    ('POST', '/api/admin/notifications/n1/read') => json(200, {'ok': true}),
    ('POST', '/api/admin/notifications/read-all') => json(200, {'marked': 1}),
    ('GET', '/api/admin/exceptions') => json(200, {
      'total': 1,
      'items': [
        {
          'key': 'order:o9',
          'area': 'order',
          'severity': 'high',
          'title': 'Order #O9 needs attention',
          'detail': 'stuck',
          'order_id': 'o9',
          'at': 1766200000000,
        },
      ],
    }),
    ('GET', '/api/admin/tasks') => json(200, {
      'items': [
        {
          'id': 't1',
          'title': 'Call the supplier',
          'notes': '',
          'status': 'pending',
          'priority': 'high',
          'overdue': true,
          'source': 'manual',
        },
      ],
    }),
    ('POST', '/api/admin/tasks') => json(200, {'id': 't2', 'title': 'New one', 'status': 'pending', 'priority': 'medium'}),
    ('PATCH', '/api/admin/tasks/t1') => json(200, {'id': 't1', 'title': 'Call the supplier', 'status': 'completed', 'priority': 'high'}),
    ('GET', '/api/admin/listings') => json(200, {
      'items': [
        {
          'id': 'l1',
          'title': 'Desk lamp',
          'shop': 'Lamp Shop',
          'category': 'Home',
          'currency': 'gbp',
          'images': ['http://insecure.example/x.jpg'],
          'skus': [
            {'price': 20, 'margin_pct': 8},
            {'price': 25, 'margin_pct': 30},
          ],
        },
      ],
      'total': 1,
      'page': 1,
      'pages': 1,
    }),
    ('POST', '/api/admin/listings/l1/approve') => json(200, {'id': 'l1', 'status': 'active'}),
    ('POST', '/api/admin/listings/l1/reject') => json(200, {'id': 'l1', 'status': 'rejected'}),
    ('GET', '/api/admin/returns') => json(200, [
      {
        'id': 'r1',
        'status': 'requested',
        'reason_label': 'Damaged',
        'note': 'Broken glass',
        'buyer': 'buyer@example.test',
        'currency': 'gbp',
        'value': 22.45,
        'items': [
          {'title': 'Lamp', 'qty': 1, 'shop': 'Kinan Store'},
        ],
        'created_at': 1766200000000,
      },
    ]),
    ('GET', '/api/admin/requests') => json(200, [
      {
        'id': 'q1',
        'title': 'Red kettle',
        'link': 'https://item.example/123',
        'note': '',
        'qty': 1,
        'status': 'new',
        'reply': '',
        'buyer': 'buyer@example.test',
      },
    ]),
    ('PATCH', '/api/admin/requests/q1') => json(200, {'id': 'q1', 'title': 'Red kettle', 'status': 'declined', 'reply': 'Not available'}),
    ('GET', '/api/admin/payouts') => json(200, [
      {
        'id': 'p1',
        'shop': 'Lamp Shop',
        'status': 'requested',
        'currency': 'gbp',
        'amount': 100,
        'fee': 1.5,
        'net': 98.5,
        'created_at': 1766200000000,
      },
      {'id': 'p2', 'shop': 'Tea Shop', 'status': 'paid', 'currency': 'gbp', 'amount': 40, 'fee': 0, 'net': 40},
    ]),
    ('GET', '/api/admin/ledger') => json(200, {
      'totals': {'debit': '1200.50', 'credit': '1200.50', 'postings': 12, 'balanced': true},
      'approvals': [
        {'order_id': 'o1'},
      ],
      'recent': [
        {'description': 'Order payment', 'amount_gbp': '49.90', 'at': '2026-12-19T10:00:00Z'},
      ],
    }),
    _ => json(404, {'error': 'not found (test)'}),
  };
};
