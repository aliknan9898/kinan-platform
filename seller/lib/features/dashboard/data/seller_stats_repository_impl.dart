// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/seller_paths.dart';
import '../domain/seller_stats.dart';

class SellerStatsRepositoryImpl implements SellerStatsRepository {
  SellerStatsRepositoryImpl(this._api);
  final KinanApiClient _api;

  static SellerStats decode(JsonReader r) {
    final currency = r.strOrNull('currency') ?? 'usd';
    final perDay = r.objOrNull('per_day')?.json ?? const <String, dynamic>{};
    final days = perDay.keys.toList()..sort();
    return SellerStats(
      days: r.intOrNull('days') ?? 30,
      views: r.intOrNull('views') ?? 0,
      orders: r.intOrNull('orders') ?? 0,
      revenue: r.numOrNull('revenue') == null ? Money(0, currency.toUpperCase()) : r.moneyFromMajor('revenue', currency),
      perDay: [for (final d in days) (d, (perDay[d] as num?)?.toInt() ?? 0)],
      products: [
        for (final p in r.objects('products'))
          ProductStats(
            id: p.str('id'),
            title: p.strOrNull('title') ?? '',
            views: p.intOrNull('views') ?? 0,
            orders: p.intOrNull('orders') ?? 0,
            conversion: p.numOrNull('conversion')?.toDouble(),
          ),
      ],
    );
  }

  @override
  Future<SellerStats> stats({int days = 30}) => _api.getObject(SellerPaths.stats, decode, query: {'days': '$days'});
}
