// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

// Backend answers shaped like src/server.js (seller routes). Invented test data only.

Map<String, dynamic> sellerUser({String role = 'seller', bool mustChange = false}) => {
  'id': 'u1',
  'email': 'shop@example.test',
  'name': 'Test Seller',
  'role': role,
  'seller_id': role == 'seller' ? 's1' : null,
  'must_change_password': mustChange,
};

Map<String, dynamic> shop({String status = 'active', bool termsOk = true, Map<String, dynamic>? verification}) => {
  'id': 's1',
  'shop_name': 'Test Shop',
  'status': status,
  'terms_ok': termsOk,
  'terms_version': '2026-11',
  'verification': ?verification,
  'description': 'Handmade mugs',
  'return_policy': 'Returns within 7 days if damaged.',
  'default_markup_pct': 30,
  'profit_commission_pct': 20,
  'commission_pct': 8,
};

Map<String, dynamic> order({String id = 'ord_0000abcd1234', String status = 'paid', Map<String, dynamic>? purchase}) => {
  'id': id,
  'status': status,
  'status_label': status == 'cancelled' ? 'Cancelled' : 'Paid',
  'created_at': '2026-12-01T10:00:00Z',
  'currency': 'usd',
  'revenue': 42.5,
  'lines': [
    {'title': 'Blue mug', 'props': 'Colour:Blue;Size:L', 'qty': 2, 'image': ''},
  ],
  'purchase': ?purchase,
};

Map<String, dynamic> dashboard() => {
  'counts': {'active': 3, 'pending_review': 1, 'rejected': 2, 'paused': 0},
  'orderCount': 5,
  'recent': [order()],
  'awaiting': 1,
  'problems': 0,
  'preparing': 2,
  'earnings': {'currency': 'usd', 'pending': 10, 'available': 25.5, 'requested': 0, 'withdrawn': 100, 'min_withdrawal': 20},
};

Map<String, dynamic> product({String id = 'p1', String status = 'active'}) => {
  'id': id,
  'title': 'Blue mug $id',
  'status': status,
  'currency': 'usd',
  'skus': [
    {'price': 9.99},
    {'price': 14.5},
  ],
  'own_images': <String>[],
  'images': <String>[],
  if (status == 'rejected') 'review': {'reason': 'Add a clearer photo'},
};

Map<String, dynamic> products(List<Map<String, dynamic>> items, {int page = 1, int pages = 1}) => {
  'items': items,
  'page': page,
  'pages': pages,
  'total': items.length,
  'counts': {'all': items.length, 'active': items.where((p) => p['status'] == 'active').length},
};

Map<String, dynamic> earnings() => {
  'currency': 'usd',
  'pending': 10,
  'available': 25.5,
  'requested': 5,
  'withdrawn': 100,
  'min_withdrawal': 20,
  'entries': [
    {
      'type': 'sale',
      'status': 'payable',
      'gross': 19.50,
      'commission': 2.25,
      'cost': 5,
      'net': 12.25,
      'order_id': 'ord_0000abcd1234',
      'created_at': '2026-12-02T10:00:00Z',
    },
  ],
  'payouts': [
    {'status': 'paid', 'amount': 100, 'created_at': '2026-11-20T10:00:00Z'},
  ],
};

Map<String, dynamic> stats() => {
  'days': 30,
  'views': 120,
  'orders': 3,
  'revenue': 59.97,
  'currency': 'usd',
  'per_day': {'2026-12-02': 40, '2026-12-01': 80},
  'products': [
    {'id': 'p1', 'title': 'Blue mug p1', 'views': 100, 'orders': 3, 'units': 4, 'revenue': 59.97, 'conversion': 3},
    {'id': 'p2', 'title': 'Blue mug p2', 'views': 0, 'orders': 0, 'units': 0, 'revenue': 0, 'conversion': null},
  ],
};
