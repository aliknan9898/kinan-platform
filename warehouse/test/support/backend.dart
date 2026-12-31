// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

import 'fake_http.dart';

const staff = {'id': 'usr_wh', 'name': 'Wei Staff', 'email': 'wei@example.test', 'role': 'warehouse'};

Map<String, Object?> order(String id, [Map<String, Object?> more = const {}]) => {
  'id': id,
  'status': 'ready_to_ship',
  'status_label': 'Ready to ship',
  'can_ship': true,
  'hold': false,
  'recipient': 'Rob Receiver',
  'destination': 'Valletta, MT',
  'items': 2,
  'parcels_received': 2,
  'parcels_total': 2,
  'weight_g': 850,
  'ship_group': null,
  'packaging': 'standard',
  'qc_requested': false,
  'inspection_items': <Object>[],
  'qc_photos': 0,
  'qc_review': null,
  'combine_with': <String>[],
  ...more,
};

Map<String, Object?> parcel(String id, String tracking, String status, [Map<String, Object?> more = const {}]) => {
  'id': id,
  'tracking': tracking,
  'status': status,
  'status_label': {'expected': 'Expected', 'received': 'Received', 'qc_failed': 'QC failed'}[status],
  'item': 'Blue mug',
  'shop': 'Test Shop',
  'order_id': 'mko_order0001',
  ...more,
};

Map<String, Object?> receiveAnswer({
  bool matched = true,
  bool duplicate = false,
  bool updated = false,
  String status = 'received',
  Map<String, Object?>? customer,
  String? inspect,
  String next = 'All parcels are here: pack and ship the order',
}) => {
  'parcel': {'tracking': 'SF100200300', 'status': status, 'received_at': '2026-12-20T10:00:00.000Z'},
  'matched': matched,
  'duplicate': duplicate,
  'updated': updated,
  'readback': {
    'customer': customer,
    'inspection_order_id': inspect,
    'order_ref': matched ? 'order0001' : null,
    'item': matched ? 'Blue mug' : null,
    'shop': matched ? 'Test Shop' : null,
    'parcels_received': 2,
    'parcels_total': 2,
    'location': 'A-01',
    'weight_g': 850,
    'next': next,
  },
};

Map<String, Object?> stored(String id, String tracking, [Map<String, Object?> more = const {}]) => {
  'id': id,
  'tracking': tracking,
  'weight_g': 500,
  'location': 'S-1',
  'combined': 0,
  ...more,
};

/// A small warehouse behind the fake adapter. Change the fields to change what it answers.
class Warehouse {
  Map<String, Object?> user = staff;
  bool down = false;
  Map<String, Object?> receive = receiveAnswer();
  ResponseBody Function(RequestOptions o)? label;
  final couriers = <String, Object?>{
    'dhl': true,
    'aramex': false,
    'easypost': true,
    'easypost_labels': false,
    'carriers': [
      {'key': 'dhl', 'label': 'DHL'},
      {'key': 'other', 'label': 'Other'},
    ],
  };

  /// Kinan's warehouses, as `GET /api/warehouse/addresses` answers.
  Map<String, Object?> addresses = {'warehouses': <Object>[], 'pending': <Object>[]};
  final overview = <String, Object?>{
    'counts': {'expected': 1, 'in_stock': 3, 'qc_failed': 1, 'unmatched': 1, 'ready_orders': 1, 'in_transit': 1},
    'by_location': <Object>[],
    'repack_required': false,
    'packaging': {
      'bag': {'name': 'Bag 25 × 35 cm', 'length_cm': 35, 'width_cm': 25},
      'box_s': {'name': 'Box 30 × 20 × 10 cm', 'length_cm': 30, 'width_cm': 20, 'height_cm': 10},
      'other': {'name': 'Other size'},
    },
    'storage': [
      {
        'id': 'u1:cn',
        'recipient': 'Rob Vella',
        'kinan_id': 'KN1234',
        'warehouse_name': 'Guangzhou',
        'parcels': [
          stored('s1', 'ST001'),
          stored('s2', 'ST002', {'size': '30 × 20 × 10 cm', 'packaging': 'Box 30 × 20 × 10 cm', 'combined': 3}),
          stored('s3', 'ST003', {
            'booking': {
              'ref': 'KS-1',
              'status': 'booked',
              'carrier': 'DHL Express',
              'to': 'Valletta, MT',
              'incoterm': 'DAP',
              'tracking': 'DHL321',
              'label': true,
            },
          }),
          stored('s4', 'ST004', {
            'booking': {'ref': 'KS-2', 'status': 'pending_payment', 'label': false},
          }),
          stored('s5', 'ST005', {
            'care': {'ref': 'PC-1', 'service_label': 'Photo inspection', 'status': 'paid'},
          }),
        ],
      },
    ],
    'services': [
      {
        'id': 'job1',
        'ref': 'PC-1',
        'service': 'inspection',
        'service_label': 'Photo inspection',
        'status': 'problem',
        'recipient': 'Rob Vella',
        'kinan_id': 'KN1234',
        'parcels': [stored('s5', 'ST005')],
        'note': 'Check the lid',
        'problem': 'The photo is dark',
        'photos': 2,
        'cancel_requested': false,
      },
      {
        'id': 'job2',
        'ref': 'PC-2',
        'service': 'combine',
        'service_label': 'Combine into one box',
        'status': 'paid',
        'recipient': 'Ana Borg',
        'parcels': [stored('s6', 'ST006'), stored('s7', 'ST007')],
        'photos': 0,
        'cancel_requested': false,
      },
      {
        'id': 'job3',
        'ref': 'PC-3',
        'service': 'combine',
        'service_label': 'Combine into one box',
        'status': 'paid',
        'recipient': 'Ivo Zahra',
        'parcels': [stored('s8', 'ST008')],
        'photos': 0,
        'cancel_requested': true,
      },
    ],
    'expected': [
      parcel('p1', 'SF100200300', 'expected', {'carrier': 'SF Express'}),
    ],
    'in_stock': [
      parcel('p2', 'YT555', 'received', {'location': 'A-01', 'weight_g': 850, 'received_at': '2026-12-20T10:00:00.000Z'}),
      parcel('p3', 'YT666', 'qc_failed'),
      parcel('p4', 'YT777', 'received', {'unmatched': true, 'order_id': null, 'item': null, 'shop': null}),
    ],
    'orders': [
      order('mko_order0001', {
        'combine_with': ['mko_order0002'],
        'ship_group': 'box1',
      }),
      order('mko_order0002', {
        'can_ship': false,
        'hold': true,
        'ship_group': 'box1',
        'qc_requested': true,
        'inspection_items': [
          {'title': 'Red shoes', 'props': 'Size 42', 'qty': 1},
        ],
      }),
      order('mko_order0003', {'status': 'awaiting_parcels', 'status_label': 'Awaiting parcels', 'can_ship': false, 'parcels_received': 0}),
    ],
    'shipments': [
      {
        'id': 'shp_1',
        'order_id': 'mko_order0009',
        'carrier': 'DHL Express',
        'tracking': 'DHL123456',
        'tracking_url': 'https://www.dhl.com/track?id=DHL123456',
        'status': 'in_transit',
        'parcel_ids': ['a', 'b'],
        'destination': {'city': 'Valletta', 'country': 'MT'},
        'cost': 12.5,
        'label': {'type': 'pdf'},
        'shipped_at': '2026-12-21T10:00:00.000Z',
      },
    ],
  };

  ResponseBody call(RequestOptions o, int _) {
    if (down) offline(o);
    final path = o.uri.path.replaceFirst('/api/', '');
    return switch ((o.method, path)) {
      ('POST', 'auth/login') =>
        (o.data as Map)['password'] == 'right'
            ? json(200, {'token': 'tok', 'user': user})
            : json(401, {'error': 'Incorrect email or password'}),
      ('POST', 'auth/google/handoff') => json(200, {'token': 'tok-g', 'user': user}),
      ('POST', 'auth/logout') => json(200, {'ok': true}),
      ('GET', 'me') => json(200, {'user': user}),
      ('GET', 'warehouse/overview') => json(200, overview),
      ('GET', 'warehouse/addresses') => json(200, addresses),
      ('GET', 'warehouse/couriers') => json(200, couriers),
      ('POST', 'warehouse/receive') => json(200, receive),
      ('POST', 'warehouse/orders/mko_order0001/rates') => json(200, {
        'rates': [
          {
            'carrier': 'dhl',
            'carrier_label': 'DHL',
            'service': 'Express',
            'code': 'P',
            'price': 21.4,
            'currency': 'USD',
            'ddp': true,
            'eta': '2026-12-28T00:00',
          },
          {
            'carrier': 'easypost',
            'carrier_label': 'EasyPost',
            'service': 'Priority',
            'code': 'r1',
            'price': 9,
            'currency': 'USD',
            'via': 'USPS',
            'eta': '3 days',
          },
        ],
        'errors': ['Aramex: not available'],
      }),
      ('POST', 'warehouse/orders/mko_order0001/label') =>
        label?.call(o) ??
            json(200, {
              'id': 'shp_2',
              'carrier': 'DHL Express',
              'tracking': 'DHL999',
              'label': {'type': 'pdf'},
            }),
      ('GET', 'warehouse/shipments/shp_1/label') => ResponseBody.fromString(
        '',
        302,
        headers: {
          'location': ['https://labels.example.test/1.pdf'],
        },
      ),
      ('GET', 'warehouse/shipments/shp_2/label' || 'warehouse/storage/s3/label') => ResponseBody.fromString(
        '%PDF-1.4 test',
        200,
        headers: {
          'content-type': ['application/pdf'],
        },
      ),
      ('POST', _) when path.startsWith('warehouse/') => json(200, {'ok': true}),
      _ => json(404, {'error': 'Not found'}),
    };
  }
}
