// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/network/api_client.dart';

import '../../core/json_read.dart';
import '../../core/warehouse_paths.dart';

/// A parcel from a supplier, as `parcelView` in src/services/warehouse.js returns it.
class Parcel {
  const Parcel({
    required this.id,
    required this.tracking,
    required this.status,
    required this.statusLabel,
    this.orderId = '',
    this.item = '',
    this.shop = '',
    this.location = '',
    this.weightG = 0,
    this.unmatched = false,
  });

  factory Parcel.fromJson(Map<String, dynamic> j) => Parcel(
    id: J.s(j['id']),
    tracking: J.s(j['tracking']),
    status: J.s(j['status']),
    statusLabel: J.s(j['status_label']),
    orderId: J.s(j['order_id']),
    item: J.s(j['item']),
    shop: J.s(j['shop']),
    location: J.s(j['location']),
    weightG: J.i(j['weight_g']),
    unmatched: J.b(j['unmatched']),
  );

  final String id;
  final String tracking;
  final String status;
  final String statusLabel;
  final String orderId;
  final String item;
  final String shop;
  final String location;
  final int weightG;
  final bool unmatched;

  bool get failed => status == 'qc_failed';
}

/// An order the warehouse is collecting or can ship (`lists().orders`).
class WhOrder {
  const WhOrder({
    required this.id,
    required this.status,
    required this.statusLabel,
    required this.destination,
    required this.recipient,
    required this.parcelsTotal,
    required this.parcelsReceived,
    required this.canShip,
    required this.qcRequested,
    required this.qcPhotos,
    required this.combineWith,
  });

  factory WhOrder.fromJson(Map<String, dynamic> j) => WhOrder(
    id: J.s(j['id']),
    status: J.s(j['status']),
    statusLabel: J.s(j['status_label']),
    destination: J.s(j['destination']),
    recipient: J.s(j['recipient']),
    parcelsTotal: J.i(j['parcels_total']),
    parcelsReceived: J.i(j['parcels_received']),
    canShip: J.b(j['can_ship']),
    qcRequested: J.b(j['qc_requested']),
    qcPhotos: J.i(j['qc_photos']),
    combineWith: [for (final x in (j['combine_with'] is List ? j['combine_with'] as List : const [])) '$x'],
  );

  final String id;
  final String status;
  final String statusLabel;
  final String destination;
  final String recipient;
  final int parcelsTotal;
  final int parcelsReceived;
  final bool canShip;
  final bool qcRequested;
  final int qcPhotos;
  final List<String> combineWith;

  /// The short reference the website shows (last 8 of the id, upper case).
  String get ref => id.length > 8 ? id.substring(id.length - 8).toUpperCase() : id.toUpperCase();
}

/// A shipment that left the warehouse.
class Shipment {
  const Shipment({
    required this.id,
    this.orderId = '',
    required this.carrier,
    required this.tracking,
    required this.status,
    required this.destination,
    this.trackingUrl = '',
  });

  factory Shipment.fromJson(Map<String, dynamic> j) {
    final d = J.map(j['destination']);
    return Shipment(
      id: J.s(j['id']),
      orderId: J.s(j['order_id']),
      carrier: J.s(j['carrier']),
      tracking: J.s(j['tracking']),
      status: J.s(j['status']),
      destination: [J.s(d['city']), J.s(d['country'])].where((x) => x.isNotEmpty).join(', '),
      trackingUrl: J.s(j['tracking_url']),
    );
  }

  final String id;
  final String orderId;
  final String carrier;
  final String tracking;
  final String status;
  final String destination;
  final String trackingUrl;
}

/// `GET /api/warehouse/overview`: counts and every list the warehouse works from.
class Overview {
  const Overview({required this.counts, required this.expected, required this.inStock, required this.orders, required this.shipments});

  factory Overview.fromJson(Map<String, dynamic> j) => Overview(
    counts: {for (final e in J.map(j['counts']).entries) e.key: J.i(e.value)},
    expected: [for (final p in J.list(j['expected'])) Parcel.fromJson(p)],
    inStock: [for (final p in J.list(j['in_stock'])) Parcel.fromJson(p)],
    orders: [for (final o in J.list(j['orders'])) WhOrder.fromJson(o)],
    shipments: [for (final s in J.list(j['shipments'])) Shipment.fromJson(s)],
  );

  final Map<String, int> counts;
  final List<Parcel> expected;
  final List<Parcel> inStock;
  final List<WhOrder> orders;
  final List<Shipment> shipments;

  int count(String key) => counts[key] ?? 0;
}

/// What the server says after a scan (`receive` in src/services/warehouse.js).
class ReceiveResult {
  const ReceiveResult({required this.parcel, required this.matched, required this.duplicate, required this.next});

  factory ReceiveResult.fromJson(Map<String, dynamic> j) => ReceiveResult(
    parcel: Parcel.fromJson(J.map(j['parcel'])),
    matched: J.b(j['matched']),
    duplicate: J.b(j['duplicate']),
    next: J.s(J.map(j['readback'])['next']),
  );

  final Parcel parcel;
  final bool matched;
  final bool duplicate;
  final String next;
}

class WarehouseRepository {
  WarehouseRepository(this.api);
  final ApiClient api;

  Future<Overview> overview() async => Overview.fromJson(await api.get<Map<String, dynamic>>(WhPaths.overview));

  /// Receives a parcel. A second scan of a parcel already received answers `duplicate: true` and changes nothing
  /// unless [update] is set, so a double tap or a scanner that fires twice never doubles a record.
  Future<ReceiveResult> receive({
    required String tracking,
    String? location,
    int? weightG,
    bool qcPass = true,
    String? notes,
    bool update = false,
  }) async => ReceiveResult.fromJson(
    await api.post<Map<String, dynamic>>(
      WhPaths.receive,
      data: {
        'tracking': tracking.trim(),
        if (location != null && location.trim().isNotEmpty) 'location': location.trim(),
        'weight_g': ?weightG,
        'qc': qcPass ? 'pass' : 'fail',
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
        if (update) 'update': true,
      },
    ),
  );

  Future<void> assign(String parcelId, String orderId) => api.post<dynamic>(WhPaths.assign(parcelId), data: {'order_id': orderId});

  /// Records a shipment with the carrier and tracking number from a label made outside the app. Buying a label in the
  /// app is not offered: it spends money with the courier, so it stays on the website.
  Future<void> ship(
    String orderId, {
    required String carrier,
    required String tracking,
    int? weightG,
    List<String> withOrders = const [],
  }) => api.post<dynamic>(
    WhPaths.ship(orderId),
    data: {'carrier': carrier.trim(), 'tracking': tracking.trim(), 'weight_g': ?weightG, if (withOrders.isNotEmpty) 'with': withOrders},
  );

  Future<void> qcPhotos(String orderId, List<String> dataUrls) => api.post<dynamic>(WhPaths.qcPhotos(orderId), data: {'images': dataUrls});

  Future<void> delivered(String orderId) => api.post<dynamic>(WhPaths.delivered(orderId));
}

final warehouseRepositoryProvider = Provider<WarehouseRepository>((ref) => WarehouseRepository(ref.watch(apiClientProvider)));

/// The warehouse lists, refreshed after every change and on pull-to-refresh.
final overviewProvider = FutureProvider.autoDispose<Overview>((ref) => ref.watch(warehouseRepositoryProvider).overview());
