// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/network/api_client.dart';

import '../../../core/admin_paths.dart';
import '../../../core/json_read.dart';
import '../domain/orders.dart';

class OrdersRepositoryImpl implements OrdersRepository {
  OrdersRepositoryImpl(this.api);
  final ApiClient api;

  static OrderRow row(Map<String, dynamic> j) {
    final address = J.map(j['shipping_address']);
    final destination = J.s(j['destination']).isNotEmpty
        ? J.s(j['destination'])
        : [J.s(address['city']), J.s(address['country'])].where((s) => s.isNotEmpty).join(', ');
    return OrderRow(
      id: J.s(j['id']),
      status: J.s(j['status']),
      statusLabel: J.s(j['status_label']).isNotEmpty ? J.s(j['status_label']) : J.s(j['status']),
      totalMinor: J.minor(j['total']),
      currency: J.currency(j['currency']),
      buyer: J.s(j['buyer']),
      items: j['items'] is num ? J.i(j['items']) : J.list(j['lines']).fold(0, (a, l) => a + J.i(l['qty'])),
      shops: [
        for (final s in (j['shops'] is List ? j['shops'] as List : const []))
          if (s is String) s,
      ],
      destination: destination,
      testPayment: J.b(j['test_payment']),
      createdAt: J.time(j['created_at']),
    );
  }

  @override
  Future<List<OrderRow>> list({String status = ''}) async {
    final r = await api.get<List<dynamic>>(AdminPaths.orders, query: {if (status.isNotEmpty) 'status': status});
    return [
      for (final j in r)
        if (j is Map<String, dynamic>) row(j),
    ];
  }

  @override
  Future<OrderDetail> detail(String id) async {
    final j = await api.get<Map<String, dynamic>>(AdminPaths.order(id));
    final address = J.map(j['shipping_address']);
    return OrderDetail(
      row: row(j),
      lines: [
        for (final l in J.list(j['lines']))
          OrderLine(title: J.s(l['title']), props: J.s(l['props']), qty: J.i(l['qty']), priceMinor: J.minor(l['price'])),
      ],
      subOrders: [
        for (final s in J.list(j['sub_orders']))
          SubOrder(shop: J.s(s['shop']), statusLabel: J.s(s['status_label']).isNotEmpty ? J.s(s['status_label']) : J.s(s['status'])),
      ],
      subtotalMinor: J.minor(j['subtotal']),
      shippingMinor: J.minor(j['shipping_fee']),
      recipient: J.s(address['name']),
      timeline: [
        for (final e in J.list(j['timeline']))
          if (J.time(e['at']) case final DateTime at) (at: at, event: J.s(e['event'])),
      ],
    );
  }
}
