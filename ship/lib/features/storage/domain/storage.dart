// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// A parcel kept for this customer in a KINAN warehouse (`GET /api/ship/parcels`, src/services/storedShip.js).
class StoredParcel {
  const StoredParcel({
    required this.id,
    required this.tracking,
    this.warehouse,
    this.country,
    this.city,
    this.weightG,
    this.canShip = false,
    this.waiting,
  });
  final String id;
  final String tracking;
  final String? warehouse;
  final String? country;
  final String? city;
  final int? weightG;
  final bool canShip;

  /// Why it cannot be sent now: `booked`, `service`, `warehouse`, `measure` or `repack`.
  final String? waiting;

  /// A paid service can still be asked for it.
  bool get free => !const {'booked', 'service', 'warehouse'}.contains(waiting);
}

enum CareService { inspection, combine }

/// One paid (or free) service on stored parcels: `customerView` in src/services/parcelCare.js.
class CareJob {
  const CareJob({
    required this.id,
    required this.ref,
    required this.serviceLabel,
    required this.status,
    required this.statusLabel,
    this.parcels = const [],
    this.priceMinor = 0,
    this.payUrl,
    this.demoPayment = false,
    this.photos = 0,
    this.revision = 0,
    this.problem,
    this.canCancel = false,
    this.cancelRequested = false,
  });
  final String id;
  final String ref;
  final String serviceLabel;
  final String status;
  final String statusLabel;
  final List<String> parcels;
  final int priceMinor;
  final String? payUrl;
  final bool demoPayment;
  final int photos;

  /// The set of photos the customer looked at; a decision about an older set is refused.
  final int revision;
  final String? problem;
  final bool canCancel;
  final bool cancelRequested;
}

class StorageView {
  const StorageView({required this.parcels, required this.jobs, this.prices = const {}, this.repacked = false});
  final List<StoredParcel> parcels;
  final List<CareJob> jobs;

  /// Price of one parcel in cents; a service that is not offered is absent. 0 is free.
  final Map<CareService, int> prices;
  final bool repacked;
}

class CollectWarehouse {
  const CollectWarehouse(this.key, this.name);
  final String key;
  final String name;
}

/// What is best to do with a box now; an estimate, never the price that is charged.
class CollectAdvice {
  const CollectAdvice({required this.carrier, required this.service, required this.togetherMinor, this.savingMinor, this.departsOn});
  final String carrier;
  final String service;
  final int togetherMinor;
  final int? savingMinor;
  final DateTime? departsOn;
}

/// Parcels waited for in one warehouse, to leave in one box (`view` in src/services/collect.js).
class CollectPlan {
  const CollectPlan({
    required this.id,
    required this.status,
    required this.statusLabel,
    required this.warehouse,
    required this.toCountry,
    this.expected,
    this.reason,
    this.arrived = 0,
    this.coming = 0,
    this.weightG,
    this.freeUntil,
    this.boxId,
    this.combineMinor,
    this.advice,
  });
  final String id;
  final String status;
  final String statusLabel;
  final String warehouse;
  final String toCountry;
  final int? expected;
  final String? reason;
  final int arrived;
  final int coming;
  final int? weightG;
  final DateTime? freeUntil;
  final String? boxId;
  final int? combineMinor;
  final CollectAdvice? advice;
  bool get open => status == 'collecting' || status == 'ready';
}

class CollectView {
  const CollectView({this.plans = const [], this.warehouses = const [], this.waitDays = 30, this.maxWaitDays = 30, this.maxParcels = 20});
  final List<CollectPlan> plans;
  final List<CollectWarehouse> warehouses;
  final int waitDays;
  final int maxWaitDays;
  final int maxParcels;
}

/// Where the customer pays: Stripe's page in the browser, or nothing to pay.
typedef PayPage = String?;

abstract interface class StorageRepository {
  Future<StorageView> storage();

  /// [priceMinor] is the price the customer read; the server refuses another one.
  Future<PayPage> ask(CareService service, List<String> parcelIds, {required int priceMinor, String note = ''});
  Future<void> demoPay(String jobId);
  Future<void> decide(String jobId, {required bool ok, required int revision, String note = ''});
  Future<void> cancel(String jobId);
  Future<List<int>> photo(String jobId, int n, int revision);

  Future<CollectView> collect();
  Future<void> startCollecting({required String warehouseKey, required String toCountry, String expected = '', String waitDays = ''});
  Future<PayPage> packTogether(String planId, {required int priceMinor});
  Future<void> stopCollecting(String planId);
}
