// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';

/// One line of the customer's order list (`GET /api/buyer/orders`).
class OrderSummary {
  const OrderSummary({
    required this.id,
    required this.status,
    required this.total,
    required this.itemCount,
    this.statusLabel,
    this.placedAt,
    this.firstTitle,
    this.imageUrl,
    this.moreLines = 0,
  });

  final String id;

  /// Backend code: `pending_payment`, `paid`, `procuring`, `awaiting_parcels`, `ready_to_ship`, `shipped`, `delivered`,
  /// `cancelled`, `refunded`, `attention`.
  final String status;
  final String? statusLabel;
  final Money total;
  final int itemCount;
  final DateTime? placedAt;
  final String? firstTitle;
  final String? imageUrl;

  /// Order lines after the first one (the website's "+N").
  final int moreLines;

  bool get delivered => status == 'delivered';
  bool get closed => const {'cancelled', 'refunded'}.contains(status);
}

abstract interface class OrdersRepository {
  /// Newest first.
  Future<List<OrderSummary>> list();
}
