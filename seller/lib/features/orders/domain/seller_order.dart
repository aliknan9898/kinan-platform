// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';

/// One line of a seller's order. Buyer names and addresses never reach the seller.
class SellerOrderLine {
  const SellerOrderLine({required this.title, required this.qty, required this.price, this.option, this.imageUrl});
  final String title;
  final String? option;
  final int qty;
  final Money price;
  final String? imageUrl;
}

/// The supplier purchase behind the order (website `orderRow`): Kinan or the seller buys it from the supplier.
class SellerPurchase {
  const SellerPurchase({required this.direct, required this.status, required this.statusLabel, this.manual = false, this.error});
  final bool direct;
  final bool manual;
  final String status;
  final String statusLabel;
  final String? error;

  /// The supplier waits for the seller's payment (Taobao `WAIT_BUYER_PAY`).
  bool get awaitingPayment => status.contains('WAIT_BUYER_P');
}

/// `orders.sellerView` in src/services/orders/orders.js.
class SellerParcel {
  const SellerParcel(this.status, this.numbers, this.events, this.error, this.deadline);
  final String status;
  final List<String> numbers;
  final List<(DateTime?, String, String)> events;
  final String? error;
  final String? deadline;
}

class SellerOrder {
  const SellerOrder({
    required this.id,
    required this.status,
    required this.statusLabel,
    required this.lines,
    required this.revenue,
    this.placedAt,
    this.purchase,
    this.purchaseStatuses = const [],
    this.parcels = const [],
    this.costCny,
  });

  /// What this seller's lines cost at the supplier, in yuan (website "cost ¥…"); absent or 0 when unknown.
  final Money? costCny;

  final String id;
  final String status;
  final String statusLabel;
  final DateTime? placedAt;
  final List<SellerOrderLine> lines;

  /// What the buyer paid for this seller's lines.
  final Money revenue;
  final SellerPurchase? purchase;

  /// Status of every supplier purchase (`purchases[].status`).
  final List<String> purchaseStatuses;
  final List<SellerParcel> parcels;

  /// Website `isCancelled()` / server `sellerCancelled`: cancelled or refunded, or every purchase cancelled.
  /// Nothing is left to do, so these sit apart and can be removed from the list.
  bool get cancelled =>
      status == 'cancelled' ||
      status == 'refunded' ||
      (purchaseStatuses.isNotEmpty && purchaseStatuses.every((s) => s.toUpperCase().contains('CANCEL')));
  int get itemCount => lines.fold(0, (n, l) => n + l.qty);
}

/// One message in the seller's thread of an order (`messages.view` in src/services/accounts/messages.js).
class OrderMessage {
  const OrderMessage({required this.id, required this.fromSeller, required this.name, required this.text, this.at});
  final String id;

  /// Written by this shop (website shows "You"); otherwise the customer or Kinan support.
  final bool fromSeller;
  final String name;
  final String text;
  final DateTime? at;
}

class SellerPage<T> {
  const SellerPage({required this.items, required this.page, required this.pages, required this.total});
  final List<T> items;
  final int page;
  final int pages;
  final int total;
}

abstract interface class SellerOrdersRepository {
  /// `GET /api/seller/orders?page=` (30 per page, newest first).
  Future<SellerPage<SellerOrder>> page(int page);

  /// `POST /api/seller/orders/:id/hide` — cancelled orders only (409 otherwise). Kinan keeps the order.
  Future<void> hide(String id);
  Future<int> hideSelected(List<String> ids);

  /// `POST /api/seller/orders/hide-cancelled`; returns how many were removed from the list.
  Future<int> hideCancelled();

  /// `GET /api/seller/orders/:id/messages` — only this shop's thread, oldest first.
  Future<List<OrderMessage>> messages(String orderId);

  /// `POST /api/seller/orders/:id/messages` `{text}` (trimmed, at most 2000 characters; 30 an hour).
  Future<OrderMessage> sendMessage(String orderId, String text, String idempotencyKey);
}
