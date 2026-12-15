// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';

/// `GET /api/seller/stats` (`ops.sellerStats`): product views and paid orders of the last [days] days.
class SellerStats {
  const SellerStats({
    required this.days,
    required this.views,
    required this.orders,
    required this.revenue,
    required this.perDay,
    required this.products,
  });
  final int days;
  final int views;
  final int orders;
  final Money revenue;

  /// Views per day, oldest first (`per_day`, keyed by YYYY-MM-DD).
  final List<(String day, int views)> perDay;

  /// Live and paused products, most viewed first.
  final List<ProductStats> products;
}

class ProductStats {
  const ProductStats({required this.id, required this.title, required this.views, required this.orders, this.conversion});
  final String id;
  final String title;
  final int views;
  final int orders;

  /// Orders per view in percent (one decimal), null without views.
  final double? conversion;
}

abstract interface class SellerStatsRepository {
  Future<SellerStats> stats({int days = 30});
}
