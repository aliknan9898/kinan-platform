// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// What `GET /api/warehouse/overview` answers (src/services/shipping/warehouse.js `inventory()` + `lists()`).
class WarehouseOverview {
  const WarehouseOverview({
    required this.counts,
    required this.expected,
    required this.stock,
    required this.orders,
    required this.shipments,
  });
  final Map<String, int> counts;
  final List<Parcel> expected;
  final List<Parcel> stock;
  final List<WarehouseOrder> orders;
  final List<Shipment> shipments;
}

/// A row of a queue: what the search looks in and what the status filter compares.
sealed class QueueRow {
  const QueueRow();
  String get searchText;
  bool hasStatus(String status);
}

class Parcel extends QueueRow {
  const Parcel({
    required this.id,
    required this.tracking,
    required this.status,
    this.statusLabel = '',
    this.carrier,
    this.item,
    this.shop,
    this.orderId,
    this.location,
    this.weightG,
    this.receivedAt,
    this.unmatched = false,
  });
  final String id, tracking, status, statusLabel;
  final String? carrier, item, shop, orderId, location;
  final int? weightG;
  final DateTime? receivedAt;
  final bool unmatched;

  @override
  String get searchText => [id, orderId, tracking, carrier, item, shop, location].nonNulls.join(' ').toLowerCase();
  @override
  bool hasStatus(String s) => s == 'unmatched' ? unmatched : status == s;
}

class InspectionItem {
  const InspectionItem({required this.title, required this.props, required this.qty});
  final String title, props;
  final int qty;
}

class WarehouseOrder extends QueueRow {
  const WarehouseOrder({
    required this.id,
    required this.status,
    required this.statusLabel,
    required this.recipient,
    required this.destination,
    required this.items,
    required this.parcelsReceived,
    required this.parcelsTotal,
    required this.canShip,
    this.weightG,
    this.hold = false,
    this.shipGroup,
    this.packaging = 'standard',
    this.qcRequested = false,
    this.qcPhotos = 0,
    this.qcReview,
    this.inspectionItems = const [],
    this.combineWith = const [],
  });
  final String id, status, statusLabel, recipient, destination, packaging;
  final int items, parcelsReceived, parcelsTotal, qcPhotos;
  final int? weightG;
  final bool canShip, hold, qcRequested;
  final String? shipGroup, qcReview;
  final List<InspectionItem> inspectionItems;
  final List<String> combineWith;

  /// Photos can be sent (again) until the buyer approves them.
  bool get takesPhotos => qcRequested && status == 'ready_to_ship' && qcReview != 'approved';

  @override
  String get searchText => [id, recipient, destination].join(' ').toLowerCase();
  @override
  bool hasStatus(String s) => switch (s) {
    'hold' => hold,
    'ready_to_ship' => status == s && canShip,
    _ => status == s,
  };
}

class Shipment extends QueueRow {
  const Shipment({
    required this.id,
    required this.orderId,
    required this.carrier,
    required this.tracking,
    required this.status,
    required this.parcels,
    this.city = '',
    this.country = '',
    this.cost,
    this.hasLabel = false,
    this.trackingUrl,
    this.shippedAt,
  });
  final String id, orderId, carrier, tracking, status, city, country;
  final int parcels;

  /// What Kinan paid the courier, as the server sent it (shown, never calculated with).
  final num? cost;
  final bool hasLabel;
  final Uri? trackingUrl;
  final DateTime? shippedAt;

  bool get delivered => status == 'delivered';

  @override
  String get searchText => [id, orderId, tracking, carrier, city, country].join(' ').toLowerCase();
  @override
  bool hasStatus(String s) => status == s;
}

enum WarehouseQueue {
  expected([]),
  stock(['received', 'qc_failed', 'unmatched']),
  orders(['ready_to_ship', 'awaiting_parcels', 'attention', 'hold']),
  shipments(['in_transit', 'delivered']);

  const WarehouseQueue(this.statuses);
  final List<String> statuses;

  List<QueueRow> rowsOf(WarehouseOverview o) => switch (this) {
    expected => o.expected,
    stock => o.stock,
    orders => o.orders,
    shipments => o.shipments,
  };
}

/// `filterRows()` on the website: the status, and every search word somewhere in the row.
List<QueueRow> filterRows(List<QueueRow> rows, {String status = '', String query = ''}) {
  final words = query.toLowerCase().trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
  return [
    for (final r in rows)
      if ((status.isEmpty || r.hasStatus(status)) && words.every(r.searchText.contains)) r,
  ];
}

class ReceiveRequest {
  const ReceiveRequest({required this.tracking, this.kinanId = '', this.location = '', this.weightG, this.passed = true});
  final String tracking, kinanId, location;
  final int? weightG;
  final bool passed;

  static const minWeight = 1, maxWeight = 70000;

  /// Below this a weight is usually a scale or unit mistake (kg typed as g): the person confirms it.
  static const smallWeight = 20;

  Map<String, dynamic> toJson({required bool update}) => {
    'tracking': tracking,
    'kinan_id': kinanId,
    'location': location,
    'weight_g': weightG ?? '',
    'qc': passed ? 'pass' : 'fail',
    'update': update,
  };
}

/// The answer to a scan, with what to read back to the person holding the parcel.
class ReceiveResult {
  const ReceiveResult({
    required this.tracking,
    required this.status,
    required this.matched,
    this.duplicate = false,
    this.updated = false,
    this.receivedAt,
    this.customerName,
    this.customerKinanId,
    this.item,
    this.shop,
    this.orderRef,
    this.parcelsReceived = 0,
    this.parcelsTotal = 0,
    this.location,
    this.weightG,
    this.next,
    this.inspectionOrderId,
  });
  final String tracking, status;
  final bool matched, duplicate, updated;
  final DateTime? receivedAt;
  final String? customerName, customerKinanId, item, shop, orderRef, location, next, inspectionOrderId;
  final int parcelsReceived, parcelsTotal;
  final int? weightG;

  bool get forCustomer => customerKinanId != null;
}

class Couriers {
  const Couriers({this.dhl = false, this.aramex = false, this.easypost = false, this.easypostLabels = false, this.carriers = const []});
  final bool dhl, aramex, easypost, easypostLabels;
  final List<String> carriers;

  bool get connected => dhl || aramex || easypost;
  List<String> get names => [if (dhl) 'DHL', if (aramex) 'Aramex', if (easypost) 'EasyPost (multi-carrier)'];
}

class BoxDetails {
  const BoxDetails({required this.weightG, this.lengthCm, this.widthCm, this.heightCm, this.withOrders = const []});
  final int weightG;
  final int? lengthCm, widthCm, heightCm;
  final List<String> withOrders;

  Map<String, dynamic> toJson() => {
    'with': withOrders,
    'weight_g': weightG,
    'length_cm': ?lengthCm,
    'width_cm': ?widthCm,
    'height_cm': ?heightCm,
  };
}

class CourierRate {
  const CourierRate({
    required this.carrier,
    required this.carrierLabel,
    required this.service,
    required this.code,
    required this.price,
    required this.currency,
    this.via,
    this.eta,
    this.ddp = false,
  });
  final String carrier, carrierLabel, service, currency;

  /// Sent back exactly as the courier gave them.
  final Object? code;
  final num price;
  final String? via, eta;
  final bool ddp;
}

class RatesAnswer {
  const RatesAnswer(this.rates, this.errors);
  final List<CourierRate> rates;
  final List<String> errors;
}

class BookedLabel {
  const BookedLabel({required this.shipmentId, required this.carrier, required this.tracking, required this.hasLabel});
  final String shipmentId, carrier, tracking;
  final bool hasLabel;
}

/// A courier label: a PDF kept by Kinan, or a link to the courier's own copy.
sealed class LabelDocument {
  const LabelDocument();
}

class LabelPdf extends LabelDocument {
  const LabelPdf(this.bytes);
  final List<int> bytes;
}

class LabelLink extends LabelDocument {
  const LabelLink(this.url);
  final Uri url;
}

abstract interface class WarehouseRepository {
  Future<WarehouseOverview> overview();
  Future<ReceiveResult> receive(ReceiveRequest request, {bool update = false});
  Future<void> assign(String parcelId, String orderId);
  Future<Couriers> couriers();
  Future<void> ship(String orderId, {required String carrier, required String tracking, required BoxDetails box, String cost = ''});
  Future<RatesAnswer> rates(String orderId, BoxDetails box);
  Future<BookedLabel> buyLabel(String orderId, CourierRate rate, BoxDetails box);
  Future<LabelDocument> label(String shipmentId);
  Future<void> sendPhotos(String orderId, List<String> dataUrls);
  Future<void> confirmDelivered(String orderId);
}
