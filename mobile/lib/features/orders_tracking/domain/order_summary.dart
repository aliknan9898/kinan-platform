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
    this.hold = false,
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
  final bool hold;
  bool get hideable => delivered || closed;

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
    this.countryCode,
  });
  final String name;
  final String line1;
  final String? line2;
  final String city;
  final String? postalCode;
  final String country;
  final String? phone;

  /// ISO 3166-1 alpha-2 code (`country_code`), when the backend sent one.
  final String? countryCode;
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
    this.direct = const [],
    this.allDirect = false,
    this.hold = false,
    this.until,
    this.timeline = const {},
    this.inspection,
    this.number,
    this.weightKg,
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
  final List<Parcel> direct;
  final bool allDirect, hold;
  final DateTime? until;
  final Map<String, DateTime?> timeline;
  final Inspection? inspection;
  final String? number;

  /// Weight of the parcel as the warehouse weighed it (`shipping_settled.actual_weight_kg`); null until weighed.
  final double? weightKg;

  /// The backend accepts a cancellation only before processing starts.
  bool get cancellable => status == 'pending_payment' || status == 'paid';
}

abstract interface class OrdersRepository {
  /// Newest first.
  Future<List<OrderSummary>> list();
  Future<void> hide(List<String> ids, String key);

  Future<OrderDetail> detail(String id);

  /// `POST /api/buyer/orders/:id/cancel`; 409 once processing has started.
  Future<void> cancel(String id);
}

typedef Parcel = ({String state, String label, List<String> items, List<({String carrier, String number, String url})> tracking});
typedef Inspection = ({bool requested, int photos, int revision, String review, String note});
typedef Conversation = ({Map<String, String> shops, List<({String name, String text})> messages});

abstract interface class OrderActions {
  Future<Conversation> messages(String id);
  Future<Set<String>> reviewed(String id);
  Future<List<int>> photo(String id, int index, int revision);
  Future<List<int>> invoice(String id);
  Future<void> send(String id, String thread, String text, String key);
  Future<void> decide(String id, int revision, bool ok, String note, String key);
  Future<void> review(String id, String listing, int rating, String text, List<String> photos, String key);
}
