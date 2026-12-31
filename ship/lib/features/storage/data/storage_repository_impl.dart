// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/ship_paths.dart';
import '../domain/storage.dart';

class StorageRepositoryImpl implements StorageRepository {
  StorageRepositoryImpl({required this.api, required this.dio});
  final KinanApiClient api;

  /// The app's one Dio, for the inspection photos: they need the session header.
  final Dio dio;

  @override
  Future<StorageView> storage() async {
    final (parcels, care) = await (
      api.getObject(ShipPaths.parcels, (r) => r.objects('parcels').map(_parcel).toList()),
      api.getObject(ShipPaths.services, (r) {
        final prices = r.objOrNull('prices');
        return (
          jobs: r.objects('jobs').map(_job).toList(),
          prices: {for (final s in CareService.values) s: ?prices?.intOrNull(s.name)},
          repacked: r.flag('repacked'),
        );
      }),
    ).wait;
    return StorageView(parcels: parcels, jobs: care.jobs, prices: care.prices, repacked: care.repacked);
  }

  @override
  Future<PayPage> ask(CareService service, List<String> parcelIds, {required int priceMinor, String note = ''}) => api.postObject(
    ShipPaths.services,
    {'service': service.name, 'parcel_ids': parcelIds, 'price_minor': priceMinor, 'note': note},
    (r) => r.strOrNull('pay_url'),
  );

  @override
  Future<void> demoPay(String jobId) => api.postObject(ShipPaths.service(jobId, 'demo-pay'), const {}, (_) {});

  @override
  Future<void> decide(String jobId, {required bool ok, required int revision, String note = ''}) =>
      api.postObject(ShipPaths.service(jobId, 'decision'), {'ok': ok, 'revision': revision, 'note': note}, (_) {});

  @override
  Future<void> cancel(String jobId) => api.postObject(ShipPaths.service(jobId, 'cancel'), const {}, (_) {});

  @override
  Future<List<int>> photo(String jobId, int n, int revision) async {
    try {
      final r = await dio.get<List<int>>(
        ShipPaths.service(jobId, 'photos/$n'),
        queryParameters: {'r': revision},
        options: Options(responseType: ResponseType.bytes),
      );
      return r.data ?? const [];
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }

  @override
  Future<CollectView> collect() => api.getObject(ShipPaths.collect, (r) {
    final free = r.intOrNull('free_days') ?? 90;
    return CollectView(
      plans: r.objects('plans').map(_plan).toList(),
      warehouses: [for (final w in r.objects('warehouses')) CollectWarehouse(w.str('key'), w.str('name'))],
      waitDays: r.intOrNull('wait_days') ?? 30,
      maxWaitDays: free < 90 ? free : 90,
      maxParcels: r.intOrNull('max_parcels') ?? 20,
    );
  });

  @override
  Future<void> startCollecting({required String warehouseKey, required String toCountry, String expected = '', String waitDays = ''}) =>
      api.postObject(ShipPaths.collect, {
        'warehouse_key': warehouseKey,
        'to_country': toCountry,
        'expected': expected,
        'wait_days': waitDays,
      }, (_) {});

  @override
  Future<PayPage> packTogether(String planId, {required int priceMinor}) =>
      api.postObject(ShipPaths.collectPlan(planId, 'confirm'), {'price_minor': priceMinor}, (r) => r.strOrNull('pay_url'));

  @override
  Future<void> stopCollecting(String planId) => api.postObject(ShipPaths.collectPlan(planId, 'stop'), const {}, (_) {});

  static StoredParcel _parcel(JsonReader r) => StoredParcel(
    id: r.str('id'),
    tracking: r.strOrNull('tracking') ?? '',
    warehouse: r.strOrNull('warehouse'),
    country: r.strOrNull('country'),
    city: r.strOrNull('city'),
    weightG: r.intOrNull('weight_g'),
    canShip: r.flag('can_ship'),
    waiting: r.strOrNull('waiting'),
  );

  static CareJob _job(JsonReader r) => CareJob(
    id: r.str('id'),
    ref: r.str('ref'),
    serviceLabel: r.strOrNull('service_label') ?? '',
    status: r.strOrNull('status') ?? '',
    statusLabel: r.strOrNull('status_label') ?? '',
    parcels: r.strings('parcels'),
    priceMinor: r.intOrNull('price_minor') ?? 0,
    payUrl: r.strOrNull('pay_url'),
    demoPayment: r.flag('demo_payment'),
    photos: r.intOrNull('photos') ?? 0,
    revision: r.intOrNull('revision') ?? 0,
    problem: r.strOrNull('problem'),
    canCancel: r.flag('can_cancel'),
    cancelRequested: r.flag('cancel_requested'),
  );

  static CollectPlan _plan(JsonReader r) {
    final a = r.objOrNull('advice');
    return CollectPlan(
      id: r.str('id'),
      status: r.strOrNull('status') ?? '',
      statusLabel: r.strOrNull('status_label') ?? '',
      warehouse: r.strOrNull('warehouse') ?? '',
      toCountry: r.strOrNull('to_country') ?? '',
      expected: r.intOrNull('expected'),
      reason: r.strOrNull('reason'),
      arrived: r.intOrNull('arrived') ?? 0,
      coming: r.intOrNull('coming') ?? 0,
      weightG: r.intOrNull('weight_g'),
      freeUntil: r.timeOrNull('free_until'),
      boxId: r.strOrNull('box_id'),
      combineMinor: r.intOrNull('combine_minor'),
      advice: a == null
          ? null
          : CollectAdvice(
              carrier: a.strOrNull('carrier') ?? '',
              service: a.strOrNull('service') ?? '',
              togetherMinor: a.intOrNull('together_minor') ?? 0,
              savingMinor: a.intOrNull('saving_minor'),
              departsOn: DateTime.tryParse(a.strOrNull('departs_on') ?? ''),
            ),
    );
  }
}
