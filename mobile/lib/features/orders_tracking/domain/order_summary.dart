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

/// One line of an order as the customer bought it (prices are the order's, not today's catalogue).
class OrderLine {
  const OrderLine({required this.title, required this.qty, required this.price, this.listingId, this.option, this.imageUrl});
  final String? listingId;
  final String title;

  /// The chosen option(s), e.g. "Blue / L".
  final String? option;
  final int qty;

  /// Unit price.
  final Money price;
  final String? imageUrl;
}

/// The delivery address stored on the order.
class OrderAddress {
  const OrderAddress({
    required this.name,
    required this.line1,
    required this.city,
    required this.country,
    this.line2,
    this.postalCode,
    this.phone,
  });
  final String name;
  final String line1;
  final String? line2;
  final String city;
  final String? postalCode;
  final String country;
  final String? phone;
}

/// The full order the customer sees on its page (`GET /api/buyer/orders/:id`).
class OrderDetail {
  const OrderDetail({
    required this.id,
    required this.status,
    required this.lines,
    required this.subtotal,
    required this.shippingFee,
    required this.discount,
    required this.total,
    this.couponCode,
    this.placedAt,
    this.address,
  });

  final String id;
  final String status;
  final List<OrderLine> lines;
  final Money subtotal;
  final Money shippingFee;
  final Money discount;
  final Money total;
  final String? couponCode;
  final DateTime? placedAt;
  final OrderAddress? address;

  /// The backend accepts a cancellation only before processing starts.
  bool get cancellable => status == 'pending_payment' || status == 'paid';
}

abstract interface class OrdersRepository {
  /// Newest first.
  Future<List<OrderSummary>> list();

  Future<OrderDetail> detail(String id);

  /// `POST /api/buyer/orders/:id/cancel`; 409 once processing has started.
  Future<void> cancel(String id);
}
