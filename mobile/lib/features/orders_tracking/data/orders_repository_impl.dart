// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/network/kinan_api_client.dart';
import '../domain/order_summary.dart';

/// `GET /api/buyer/orders` → a JSON array of buyer order views. Money arrives in major units of `currency`.
class OrdersRepositoryImpl implements OrdersRepository {
  OrdersRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<List<OrderSummary>> list() => _api.getList(KinanPaths.orders, (r) {
    final lines = r.objects('lines');
    return OrderSummary(
      id: r.str('id'),
      status: r.str('status'),
      statusLabel: r.strOrNull('status_label'),
      total: r.moneyFromMajor('total', r.str('currency')),
      itemCount: lines.fold(0, (n, l) => n + (l.intOrNull('qty') ?? 1)),
      placedAt: r.timeOrNull('created_at'),
      firstTitle: lines.isEmpty ? null : lines.first.strOrNull('title'),
      imageUrl: lines.map((l) => l.strOrNull('image')).nonNulls.where((u) => u.isNotEmpty).firstOrNull,
      moreLines: lines.isEmpty ? 0 : lines.length - 1,
    );
  });
}
