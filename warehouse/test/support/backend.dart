// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

import 'fake_http.dart';

Map<String, dynamic> staff({String role = 'warehouse'}) => {
  'id': 'u1',
  'email': 'wh@kinan.test',
  'name': 'Wh',
  'role': role,
  'status': 'active',
};

Map<String, dynamic> parcel({
  String id = 'p1',
  String tracking = 'SF100',
  String status = 'expected',
  bool unmatched = false,
  String location = '',
}) => {
  'id': id,
  'tracking': tracking,
  'status': status,
  'status_label': status,
  'order_id': unmatched ? null : 'ord_aaaa1111bbbb2222',
  'item': 'Mug — White × 2',
  'shop': 'Lumen Loft',
  'location': location,
  'weight_g': 500,
  'unmatched': unmatched,
};

Map<String, dynamic> order({String id = 'ord_aaaa1111bbbb2222', bool canShip = true, bool qc = false}) => {
  'id': id,
  'status': canShip ? 'ready_to_ship' : 'awaiting_parcels',
  'status_label': canShip ? 'Ready to ship' : 'Quality check',
  'destination': 'Valletta, Malta',
  'recipient': 'Mia',
  'parcels_total': 1,
  'parcels_received': canShip ? 1 : 0,
  'can_ship': canShip,
  'qc_requested': qc,
  'qc_photos': 0,
  'combine_with': <String>[],
};

Map<String, dynamic> overview() => {
  'counts': {'expected': 1, 'in_stock': 2, 'qc_failed': 0, 'unmatched': 1, 'ready_orders': 1},
  'by_location': <String, dynamic>{},
  'expected': [parcel()],
  'in_stock': [
    parcel(id: 'p2', tracking: 'YT200', status: 'received', location: 'A-01'),
    parcel(id: 'p3', tracking: 'ZZ300', status: 'received', unmatched: true),
  ],
  'orders': [order(), order(id: 'ord_cccc3333dddd4444', canShip: false)],
  'shipments': [
    {
      'id': 's1',
      'order_id': 'ord_eeee5555ffff6666',
      'carrier': 'DHL',
      'tracking': 'JD0001',
      'status': 'shipped',
      'destination': {'city': 'Rome', 'country': 'Italy'},
    },
  ],
};

/// [me] is who signs in; [extra] answers first (return null to fall through).
ResponseBody Function(RequestOptions, int) backend({Map<String, dynamic>? me, ResponseBody? Function(RequestOptions o)? extra}) => (o, _) {
  final hit = extra?.call(o);
  if (hit != null) return hit;
  final user = me ?? staff();
  return switch ((o.method, o.uri.path)) {
    ('POST', '/api/auth/login') => json(200, {'token': 'tok-1', 'user': user}),
    ('POST', '/api/auth/logout') => json(200, {'ok': true}),
    ('GET', '/api/me') => json(200, {'user': user}),
    ('GET', '/api/warehouse/overview') => json(200, overview()),
    ('POST', '/api/warehouse/receive') => json(200, {
      'parcel': parcel(status: 'received'),
      'matched': true,
      'duplicate': false,
      'readback': {'next': 'All parcels are here: pack and ship the order'},
    }),
    ('POST', '/api/warehouse/parcels/p3/assign') => json(200, parcel(id: 'p3')),
    ('POST', '/api/warehouse/orders/ord_aaaa1111bbbb2222/ship') => json(200, {'id': 's2'}),
    ('POST', '/api/warehouse/orders/ord_eeee5555ffff6666/delivered') => json(200, {'ok': true}),
    _ => json(404, {'error': 'Not found'}),
  };
};
