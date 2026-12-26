// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

import 'fake_http.dart';

Map<String, dynamic> staffUser() => {'id': 'u1', 'email': 'ops@example.test', 'name': 'Ops', 'role': 'support'};

Map<String, dynamic> config() => {
  'demo': true,
  'currency': 'EUR',
  'limits': {'parcels': 3},
  'countries': [
    ['GB', 'United Kingdom', 'المملكة المتحدة'],
    ['MT', 'Malta', 'مالطا'],
    ['DE', 'Germany', 'ألمانيا'],
  ],
};

/// Terms as src/ship/terms.js `publicView` sends them.
Map<String, dynamic> terms(String? incoterm, String label) => {
  'status': incoterm == null ? 'unconfirmed' : 'confirmed',
  'incoterm': incoterm,
  'label': label,
  'note': 'Note for $label',
  'included_labels': ['Shipping'],
  'excluded_labels': incoterm == 'DAP' ? ['Import duty'] : <String>[],
};

Map<String, dynamic> quote() => {
  'currency': 'EUR',
  'chargeable_kg': 3,
  'customs_expected': true,
  'quote_id': 'q1',
  'options': [
    {
      'id': 'slow',
      'carrier': 'DHL',
      'service': 'Economy',
      'shipping_minor': 1500,
      'duties_taxes_minor': 300,
      'price_minor': 1800,
      'days_min': 5,
      'days_max': 7,
      'duties_estimated': true,
      'cheapest': true,
      'bookable': true,
      'door_to_door': true,
      'terms': terms('DDP', 'DDP – Duties and taxes prepaid'),
    },
    {
      'id': 'fast',
      'carrier': 'UPS',
      'service': 'Express',
      'shipping_minor': 3000,
      'duties_taxes_minor': 300,
      'price_minor': 3300,
      'days_min': 1,
      'days_max': 1,
      'fastest': true,
      'bookable': true,
      'door_to_door': true,
      'terms': terms('DDP', 'DDP – Duties and taxes prepaid'),
    },
  ],
};

Map<String, dynamic> booking({String status = 'pending_payment', bool demoPayment = true, bool label = false}) => {
  'ref': 'KS-1001',
  'status': status,
  'status_label': status == 'pending_payment' ? 'Waiting for payment' : 'Paid',
  'demo': true,
  'carrier': 'UPS',
  'service': 'Express',
  'days_min': 1,
  'days_max': 1,
  'currency': 'EUR',
  'shipping_minor': 3000,
  'duties_taxes_minor': 300,
  'price_minor': 3300,
  'from': {'city': 'London', 'country': 'GB'},
  'to': {'city': 'Valletta', 'country': 'MT'},
  'demo_payment': demoPayment && status == 'pending_payment',
  'label_available': label,
  'invoice_available': status != 'pending_payment',
  'track': {'events': <Object>[]},
  'terms': terms('DDP', 'DDP – Duties and taxes prepaid'),
};

/// A signed-in staff account and an open Kinan Ship; [extra] answers first (return null to fall through).
ResponseBody Function(RequestOptions, int) backend({bool open = true, ResponseBody? Function(RequestOptions o)? extra}) => (o, _) {
  final hit = extra?.call(o);
  if (hit != null) return hit;
  return switch ((o.method, o.uri.path)) {
    ('POST', '/api/auth/login') => json(200, {'token': 'tok-1', 'user': staffUser()}),
    ('POST', '/api/auth/logout') => json(200, {'ok': true}),
    ('GET', '/api/me') => json(200, {'user': staffUser()}),
    ('GET', '/api/ship/config') => open ? json(200, config()) : json(404, {'error': 'Not found'}),
    ('POST', '/api/ship/quotes') => json(200, quote()),
    ('POST', '/api/ship/bookings') => json(200, {...booking(), 'token': 'secret-t'}),
    ('GET', '/api/ship/bookings/KS-1001') => json(200, booking()),
    ('POST', '/api/ship/bookings/KS-1001/demo-pay') => json(200, booking(status: 'paid', label: true)),
    ('GET', '/api/ship/bookings/KS-1001/label') => ResponseBody.fromString(
      '%PDF-1.4 label',
      200,
      headers: {
        Headers.contentTypeHeader: ['application/pdf'],
      },
    ),
    _ => json(404, {'error': 'not found (test)'}),
  };
};
