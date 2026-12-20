// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// One row of `GET /api/admin/orders`. Money in integer minor units.
class OrderRow {
  const OrderRow({
    required this.id,
    required this.status,
    required this.statusLabel,
    required this.totalMinor,
    required this.currency,
    required this.buyer,
    required this.items,
    required this.shops,
    required this.destination,
    required this.testPayment,
    this.createdAt,
  });

  final String id;
  final String status;
  final String statusLabel;
  final int totalMinor;
  final String currency;
  final String buyer;
  final int items;
  final List<String> shops;
  final String destination;
  final bool testPayment;
  final DateTime? createdAt;

  /// Short reference as the website shows it.
  String get ref => id.length > 8 ? id.substring(0, 8).toUpperCase() : id.toUpperCase();
}

class OrderLine {
  const OrderLine({required this.title, required this.props, required this.qty, required this.priceMinor});
  final String title;
  final String props;
  final int qty;
  final int priceMinor;
}

class SubOrder {
  const SubOrder({required this.shop, required this.statusLabel});
  final String shop;
  final String statusLabel;
}

/// `GET /api/admin/orders/:id`, the fields this app shows.
class OrderDetail {
  const OrderDetail({
    required this.row,
    required this.lines,
    required this.subOrders,
    required this.subtotalMinor,
    required this.shippingMinor,
    required this.recipient,
    required this.timeline,
  });

  final OrderRow row;
  final List<OrderLine> lines;
  final List<SubOrder> subOrders;
  final int subtotalMinor;
  final int shippingMinor;
  final String recipient;
  final List<({DateTime at, String event})> timeline;
}

/// The status filters of the orders list (server statuses).
const orderFilters = <String>['', 'paid', 'procuring', 'attention', 'shipped', 'delivered', 'cancelled'];

abstract interface class OrdersRepository {
  Future<List<OrderRow>> list({String status = ''});
  Future<OrderDetail> detail(String id);
}
