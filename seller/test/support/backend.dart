// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

import 'fake_http.dart';
import 'fixtures.dart';

/// A backend for a signed-in seller; [extra] answers first (return null to fall through).
ResponseBody Function(RequestOptions, int) backend({
  Map<String, dynamic>? user,
  Map<String, dynamic>? shopJson,
  ResponseBody? Function(RequestOptions o)? extra,
}) => (o, _) {
  final hit = extra?.call(o);
  if (hit != null) return hit;
  final p = o.uri.path;
  final u = user ?? sellerUser();
  return switch ((o.method, p)) {
    ('POST', '/api/auth/login') => json(200, {'token': 'tok-1', 'user': u}),
    ('POST', '/api/auth/logout') => json(200, {'ok': true}),
    ('GET', '/api/me') => json(200, {'user': u}),
    ('GET', '/api/seller/me') => json(200, shopJson ?? shop()),
    ('GET', '/api/config/public') => json(200, {'taobao_kinan': false}),
    ('GET', '/api/seller/dashboard') => json(200, dashboard()),
    ('GET', '/api/seller/orders') => json(200, {
      'items': [order()],
      'page': 1,
      'pages': 1,
      'total': 1,
    }),
    ('GET', '/api/seller/products') => json(200, products([product(), product(id: 'p2', status: 'paused')])),
    ('GET', '/api/seller/earnings') => json(200, earnings()),
    ('GET', '/api/seller/stats') => json(200, stats()),
    _ => json(404, {'error': 'not found (test)'}),
  };
};
