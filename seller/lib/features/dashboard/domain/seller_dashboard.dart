// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../earnings/domain/seller_earnings.dart';
import '../../orders/domain/seller_order.dart';

/// `GET /api/seller/dashboard`.
class SellerDashboard {
  const SellerDashboard({
    required this.counts,
    required this.orderCount,
    required this.recent,
    required this.awaitingPayment,
    required this.problems,
    required this.preparing,
    required this.balance,
  });

  /// Products per status: active, pending_review, rejected, paused, unavailable, sync_errors.
  final Map<String, int> counts;
  final int orderCount;
  final List<SellerOrder> recent;

  /// Orders waiting for the seller's supplier payment.
  final int awaitingPayment;

  /// Orders with a purchase problem.
  final int problems;
  final int preparing;
  final SellerBalance balance;

  int count(String status) => counts[status] ?? 0;
}

abstract interface class SellerDashboardRepository {
  Future<SellerDashboard> dashboard();
}
