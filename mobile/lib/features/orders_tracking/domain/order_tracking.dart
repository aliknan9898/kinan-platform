// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/deep_link/app_route.dart' show Carrier;
import '../../cart_checkout/domain/delivery_estimate.dart' show DeliveryWindow;

export '../../../core/deep_link/app_route.dart' show Carrier;

/// Consolidation in the warehouse: the customer's parcels from several suppliers are merged into one box.
enum ConsolidationStatus { collecting, waitingParcels, readyForRepack, dispatched, onHold, unknown }

class ConsolidationProgress {
  const ConsolidationProgress({required this.groupCode, required this.status, required this.parcelsArrived, required this.parcelsExpected});

  /// `GRP-XXXX`, the reference shown to the customer and used by push notifications.
  final String groupCode;
  final ConsolidationStatus status;
  final int parcelsArrived;
  final int parcelsExpected;

  /// 0..1 for a progress bar; 1 once the box has left.
  double get fraction => status == ConsolidationStatus.dispatched
      ? 1
      : parcelsExpected <= 0
      ? 0
      : (parcelsArrived / parcelsExpected).clamp(0, 1).toDouble();
}

enum ShipmentSource { consolidated, warehouse, direct }

class TrackingEvent {
  const TrackingEvent({required this.text, this.at, this.place});
  final DateTime? at;
  final String text;
  final String? place;
}

/// One international parcel. [carrier] is null for carriers other than EUB / SFC / 4PX ([carrierName] still shown).
class Shipment {
  const Shipment({
    required this.source,
    required this.trackingNumber,
    required this.events,
    this.carrier,
    this.carrierName,
    this.url,
    this.stage,
  });
  final ShipmentSource source;
  final Carrier? carrier;
  final String? carrierName;
  final String trackingNumber;
  final String? url;
  final List<TrackingEvent> events;

  /// Furthest carrier milestone the backend recognised (`src/services/tracking.js`): 1 left the warehouse,
  /// 4 picked up, 5 left the origin country, 6 arrived in the destination country, 7 import customs, 8 cleared,
  /// 9 with the local carrier, 10 out for delivery, 11 ready for pickup, 12 delivered, 13 / 14 / 90 delivery
  /// problem. Null or 0 when nothing was recognised yet.
  final int? stage;
}

class OrderTracking {
  const OrderTracking({
    required this.orderId,
    required this.status,
    required this.shipments,
    this.statusLabel,
    this.window,
    this.consolidation,
  });
  final String orderId;
  final String status;
  final String? statusLabel;
  final DeliveryWindow? window;
  final ConsolidationProgress? consolidation;
  final List<Shipment> shipments;
}

abstract interface class OrderTrackingRepository {
  /// Signed-in customers, their own orders only (`GET v1/orders/:id/tracking`).
  Future<OrderTracking> tracking(String orderId);
}

typedef PublicParcel = ({String label, String number, String carrier, List<({String text, String place, DateTime? at})> events});
typedef PublicJourney = ({
  String reference,
  String status,
  String next,
  List<String> lines,
  List<PublicParcel> parcels,
  List<({String text, DateTime? at})> history,
});

abstract interface class GuestTrackingRepository {
  Future<PublicJourney> lookup(String reference, String email);
}
