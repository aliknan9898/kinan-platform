// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// What `GET /api/warehouse/overview` answers (src/services/warehouse.js `inventory()` + `lists()`).
class WarehouseOverview {
  const WarehouseOverview({
    required this.counts,
    required this.expected,
    required this.stock,
    required this.orders,
    required this.shipments,
    this.storage = const [],
    this.services = const [],
    this.packaging = const [],
    this.repackRequired = false,
  });
  final Map<String, int> counts;
  final List<Parcel> expected;
  final List<Parcel> stock;
  final List<WarehouseOrder> orders;
  final List<Shipment> shipments;
  final List<StorageCustomer> storage;
  final List<ServiceJob> services;

  /// Kinan's own packaging, with the outer size it fills in.
  final List<Packaging> packaging;

  /// The owner's rule: a stored parcel is sent only in Kinan's packaging.
  final bool repackRequired;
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
    this.warehouse,
    this.weightG,
    this.receivedAt,
    this.unmatched = false,
  });
  final String id, tracking, status, statusLabel;
  final String? carrier, item, shop, orderId, location, warehouse;
  final int? weightG;
  final DateTime? receivedAt;
  final bool unmatched;

  @override
  String get searchText => [id, orderId, tracking, carrier, item, shop, location, warehouse].nonNulls.join(' ').toLowerCase();
  @override
  bool hasStatus(String s) => s == 'unmatched' ? unmatched : status == s;
}

/// One customer's parcels in one warehouse, kept until the customer decides (`storage()` in src/services/warehouse.js).
class StorageCustomer extends QueueRow {
  const StorageCustomer({required this.id, required this.recipient, required this.parcels, this.kinanId, this.warehouse});
  final String id, recipient;
  final String? kinanId, warehouse;
  final List<StoredParcel> parcels;

  @override
  String get searchText => [
    id,
    recipient,
    kinanId,
    warehouse,
    for (final p in parcels) ...[p.tracking, p.booking?.ref, p.booking?.tracking],
  ].nonNulls.join(' ').toLowerCase();
  @override
  bool hasStatus(String s) => switch (s) {
    'kinan_ship' => parcels.any((p) => p.booking != null),
    _ => parcels.any((p) => p.free && p.toMeasure),
  };
}

class StoredParcel {
  const StoredParcel({
    required this.id,
    required this.tracking,
    this.weightG,
    this.location,
    this.size,
    this.packaging,
    this.combined = 0,
    this.toMeasure = false,
    this.booking,
    this.serviceLabel,
    this.serviceRef,
  });
  final String id, tracking;
  final int? weightG;
  final String? location, size, packaging, serviceLabel, serviceRef;

  /// How many parcels are inside this box.
  final int combined;

  /// Not measured yet, or not yet in Kinan's packaging where that is required.
  final bool toMeasure;
  final StoredBooking? booking;

  /// Nothing holds it: it can be measured, boxed or sent.
  bool get free => booking == null && serviceRef == null;
}

/// The Kinan Ship booking that holds a stored parcel. The server sends no prices here.
class StoredBooking {
  const StoredBooking({
    required this.ref,
    required this.status,
    this.carrier,
    this.to,
    this.incoterm,
    this.tracking,
    this.hasLabel = false,
  });
  final String ref, status;
  final String? carrier, to, incoterm, tracking;
  final bool hasLabel;

  bool get ready => (status == 'booked' || status == 'delivered') && tracking != null;
}

class Packaging {
  const Packaging({required this.key, required this.name, this.lengthCm, this.widthCm, this.heightCm});
  final String key, name;
  final num? lengthCm, widthCm, heightCm;
}

class ParcelSize {
  const ParcelSize({required this.weightG, required this.lengthCm, required this.widthCm, required this.heightCm, this.packaging = ''});
  final num weightG, lengthCm, widthCm, heightCm;
  final String packaging;
  static const maxSide = 270;

  Map<String, dynamic> toJson() => {
    'packaging': packaging,
    'weight_g': weightG,
    'length_cm': lengthCm,
    'width_cm': widthCm,
    'height_cm': heightCm,
  };
}

/// A paid service on stored parcels: inspection photos for the customer, or several parcels into one box.
class ServiceJob extends QueueRow {
  const ServiceJob({
    required this.id,
    required this.ref,
    required this.service,
    required this.serviceLabel,
    required this.status,
    required this.recipient,
    required this.parcels,
    this.kinanId,
    this.warehouse,
    this.note,
    this.problem,
    this.photos = 0,
    this.cancelRequested = false,
  });
  final String id, ref, service, serviceLabel, status, recipient;
  final String? kinanId, warehouse, note, problem;
  final List<StoredParcel> parcels;
  final int photos;
  final bool cancelRequested;

  bool get takesPhotos => service == 'inspection' && !cancelRequested;

  /// The server boxes only a request that is still to do.
  bool get canCombine => service == 'combine' && status == 'paid' && !cancelRequested;

  @override
  String get searchText => [id, ref, recipient, kinanId, warehouse, for (final p in parcels) p.tracking].nonNulls.join(' ').toLowerCase();
  @override
  bool hasStatus(String s) => status == s;
}

/// One of Kinan's warehouses (Admin → Customer warehouses). Without an address nothing may be sent there yet.
class WarehouseAddress {
  const WarehouseAddress({
    required this.key,
    required this.name,
    required this.address,
    this.localAddress,
    this.hours,
    this.pending = false,
  });
  final String key, name, address;
  final String? localAddress, hours;
  final bool pending;
}

/// Who pays import duty and tax for a box; the customer reads it on the order.
enum DutyPayer {
  unknown(''),
  kinan('kinan'),
  customer('customer');

  const DutyPayer(this.wire);
  final String wire;
  static DutyPayer of(String? v) => values.firstWhere((d) => d.wire == v, orElse: () => unknown);
}

/// A courier label bought (or asked for) for an order that is not marked as shipped yet (src/services/shopLabels.js).
class LabelPurchase {
  const LabelPurchase({required this.state, this.carrier, this.tracking});

  /// `buying`, `bought` or `unclear`.
  final String state;
  final String? carrier, tracking;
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
    this.labelPurchase,
  });
  final String id, status, statusLabel, recipient, destination, packaging;
  final int items, parcelsReceived, parcelsTotal, qcPhotos;
  final int? weightG;
  final bool canShip, hold, qcRequested;
  final String? shipGroup, qcReview;
  final List<InspectionItem> inspectionItems;
  final List<String> combineWith;
  final LabelPurchase? labelPurchase;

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
    this.duty = DutyPayer.unknown,
  });
  final String id, orderId, carrier, tracking, status, city, country;
  final int parcels;

  /// What Kinan paid the courier, as the server sent it (shown, never calculated with).
  final num? cost;
  final bool hasLabel;
  final Uri? trackingUrl;
  final DateTime? shippedAt;
  final DutyPayer duty;

  bool get delivered => status == 'delivered';

  @override
  String get searchText => [id, orderId, tracking, carrier, city, country].join(' ').toLowerCase();
  @override
  bool hasStatus(String s) => status == s;
}

enum WarehouseQueue {
  expected([]),
  stock(['received', 'qc_failed', 'unmatched']),
  storage(['kinan_ship', 'to_measure']),
  services(['paid', 'review', 'problem']),
  orders(['ready_to_ship', 'awaiting_parcels', 'attention', 'hold']),
  shipments(['in_transit', 'delivered']);

  const WarehouseQueue(this.statuses);
  final List<String> statuses;

  List<QueueRow> rowsOf(WarehouseOverview o) => switch (this) {
    expected => o.expected,
    stock => o.stock,
    storage => o.storage,
    services => o.services,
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
  const ReceiveRequest({
    required this.tracking,
    this.kinanId = '',
    this.location = '',
    this.warehouse = '',
    this.weightG,
    this.passed = true,
  });
  final String tracking, kinanId, location, warehouse;
  final int? weightG;
  final bool passed;

  static const minWeight = 1, maxWeight = 70000;

  /// Below this a weight is usually a scale or unit mistake (kg typed as g): the person confirms it.
  static const smallWeight = 20;

  Map<String, dynamic> toJson({required bool update}) => {
    'tracking': tracking,
    'kinan_id': kinanId,
    'location': location,
    'warehouse': warehouse,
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
    this.warehouse,
    this.weightG,
    this.next,
    this.inspectionOrderId,
  });
  final String tracking, status;
  final bool matched, duplicate, updated;
  final DateTime? receivedAt;
  final String? customerName, customerKinanId, item, shop, orderRef, location, warehouse, next, inspectionOrderId;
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
    this.ddpConfirmed = false,
  });
  final String carrier, carrierLabel, service, currency;

  /// Sent back exactly as the courier gave them.
  final Object? code;
  final num price;
  final String? via, eta;

  /// Asked for, and confirmed by the carrier: only the second may be promised to a customer.
  final bool ddp, ddpConfirmed;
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
  Future<void> ship(
    String orderId, {
    required String carrier,
    required String tracking,
    required BoxDetails box,
    String cost = '',
    DutyPayer duty = DutyPayer.unknown,
  });
  Future<RatesAnswer> rates(String orderId, BoxDetails box);
  Future<BookedLabel> buyLabel(String orderId, CourierRate rate, BoxDetails box, {DutyPayer duty = DutyPayer.unknown});

  /// Staff checked with the courier that the unclear purchase booked nothing, so the order can be shipped again.
  Future<void> labelNotBooked(String orderId);
  Future<LabelDocument> label(String shipmentId);
  Future<void> sendPhotos(String orderId, List<String> dataUrls);
  Future<void> confirmDelivered(String orderId);
  Future<void> setDutyPayer(String shipmentId, DutyPayer duty);
  Future<List<WarehouseAddress>> addresses();
  Future<void> combineStored(List<String> parcelIds, {required int weightG, String location = ''});
  Future<void> measureStored(String parcelId, ParcelSize size);
  Future<void> sendStored(String parcelId, {required String carrier, required String tracking});
  Future<void> handOverStored(String parcelId);
  Future<LabelDocument> storedLabel(String parcelId);
  Future<void> sendServicePhotos(String jobId, List<String> dataUrls);
  Future<List<int>> servicePhoto(String jobId, int n);
  Future<void> combineService(String jobId, {required int weightG, String location = ''});
}
