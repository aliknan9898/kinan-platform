// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/warehouse_paths.dart';
import '../domain/warehouse_models.dart';

class WarehouseRepositoryImpl implements WarehouseRepository {
  WarehouseRepositoryImpl({required this.api, required this.dio});
  final KinanApiClient api;

  /// The app's one Dio, for the label: it can be a redirect to the courier's own copy, which is opened in the browser
  /// instead of being followed with the session header.
  final Dio dio;

  static void _done(JsonReader _) {}

  @override
  Future<WarehouseOverview> overview() => api.getObject(WarehousePaths.overview, decodeOverview);

  @override
  Future<ReceiveResult> receive(ReceiveRequest request, {bool update = false}) =>
      api.postObject(WarehousePaths.receive, request.toJson(update: update), decodeReceive);

  @override
  Future<void> assign(String parcelId, String orderId) => api.postObject(WarehousePaths.assign(parcelId), {'order_id': orderId}, _done);

  @override
  Future<Couriers> couriers() => api.getObject(
    WarehousePaths.couriers,
    (r) => Couriers(
      dhl: r.flag('dhl'),
      aramex: r.flag('aramex'),
      easypost: r.flag('easypost'),
      easypostLabels: r.flag('easypost_labels'),
      carriers: [for (final c in r.objects('carriers')) ?c.strOrNull('label')],
    ),
  );

  @override
  Future<void> ship(String orderId, {required String carrier, required String tracking, required BoxDetails box, String cost = ''}) =>
      api.postObject(WarehousePaths.ship(orderId), {
        'carrier': carrier,
        'tracking': tracking,
        'weight_g': box.weightG,
        'cost': cost,
        'with': box.withOrders,
      }, _done);

  @override
  Future<RatesAnswer> rates(String orderId, BoxDetails box) => api.postObject(
    WarehousePaths.rates(orderId),
    box.toJson(),
    (r) => RatesAnswer([
      for (final x in r.objects('rates'))
        if (x.numOrNull('price') != null)
          CourierRate(
            carrier: x.strOrNull('carrier') ?? '',
            carrierLabel: x.strOrNull('carrier_label') ?? x.strOrNull('carrier') ?? '',
            service: x.strOrNull('service') ?? '',
            code: x.json['code'],
            price: x.json['price'] as num,
            currency: x.strOrNull('currency') ?? '',
            via: x.strOrNull('via'),
            eta: x.json['eta'] == null ? null : '${x.json['eta']}',
            ddp: x.flag('ddp'),
          ),
    ], r.strings('errors')),
  );

  @override
  Future<BookedLabel> buyLabel(String orderId, CourierRate rate, BoxDetails box) => api.postObject(
    WarehousePaths.label(orderId),
    {'carrier': rate.carrier, 'code': rate.code, 'price': rate.price, ...box.toJson()},
    (r) => BookedLabel(
      shipmentId: r.str('id'),
      carrier: r.strOrNull('carrier') ?? '',
      tracking: r.strOrNull('tracking') ?? '',
      hasLabel: r.objOrNull('label') != null,
    ),
  );

  @override
  Future<LabelDocument> label(String shipmentId) async {
    try {
      final r = await dio.get<List<int>>(
        WarehousePaths.shipmentLabel(shipmentId),
        options: Options(responseType: ResponseType.bytes, followRedirects: false, validateStatus: (s) => s != null && s < 400),
      );
      if ((r.statusCode ?? 0) < 300) return LabelPdf(r.data ?? const []);
      final url = Uri.tryParse(r.headers.value('location') ?? '');
      if (url == null || url.scheme != 'https') {
        throw const ApiException(ApiErrorKind.unknown, code: 'BAD_RESPONSE', message: 'Unexpected answer');
      }
      return LabelLink(url);
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }

  @override
  Future<void> sendPhotos(String orderId, List<String> dataUrls) =>
      api.postObject(WarehousePaths.photos(orderId), {'images': dataUrls}, _done);

  @override
  Future<void> confirmDelivered(String orderId) => api.postObject(WarehousePaths.delivered(orderId), const <String, dynamic>{}, _done);

  // ---------- decoding ----------
  static int? _int(JsonReader r, String k) => r.numOrNull(k)?.round();

  static WarehouseOverview decodeOverview(JsonReader r) {
    final counts = r.objOrNull('counts');
    return WarehouseOverview(
      counts: {for (final k in counts?.json.keys ?? const <String>[]) k: counts!.intOrNull(k) ?? 0},
      expected: r.objects('expected').map(_parcel).toList(),
      stock: r.objects('in_stock').map(_parcel).toList(),
      orders: r.objects('orders').map(_order).toList(),
      shipments: r.objects('shipments').map(_shipment).toList(),
    );
  }

  static Parcel _parcel(JsonReader r) => Parcel(
    id: r.str('id'),
    tracking: r.strOrNull('tracking') ?? '—',
    status: r.strOrNull('status') ?? '',
    statusLabel: r.strOrNull('status_label') ?? '',
    carrier: r.strOrNull('carrier'),
    item: r.strOrNull('item'),
    shop: r.strOrNull('shop'),
    orderId: r.strOrNull('order_id'),
    location: r.strOrNull('location'),
    weightG: _int(r, 'weight_g'),
    receivedAt: r.timeOrNull('received_at'),
    unmatched: r.flag('unmatched'),
  );

  static WarehouseOrder _order(JsonReader r) => WarehouseOrder(
    id: r.str('id'),
    status: r.strOrNull('status') ?? '',
    statusLabel: r.strOrNull('status_label') ?? '',
    recipient: r.strOrNull('recipient') ?? '',
    destination: r.strOrNull('destination') ?? '',
    items: r.intOrNull('items') ?? 0,
    parcelsReceived: r.intOrNull('parcels_received') ?? 0,
    parcelsTotal: r.intOrNull('parcels_total') ?? 0,
    canShip: r.flag('can_ship'),
    weightG: _int(r, 'weight_g'),
    hold: r.flag('hold'),
    shipGroup: r.strOrNull('ship_group'),
    packaging: r.strOrNull('packaging') ?? 'standard',
    qcRequested: r.flag('qc_requested'),
    qcPhotos: r.intOrNull('qc_photos') ?? 0,
    qcReview: r.strOrNull('qc_review'),
    inspectionItems: [
      for (final i in r.objects('inspection_items'))
        InspectionItem(title: i.strOrNull('title') ?? '', props: i.strOrNull('props') ?? '', qty: i.intOrNull('qty') ?? 1),
    ],
    combineWith: r.strings('combine_with'),
  );

  static Shipment _shipment(JsonReader r) {
    final to = r.objOrNull('destination');
    final url = Uri.tryParse(r.strOrNull('tracking_url') ?? '');
    return Shipment(
      id: r.str('id'),
      orderId: r.strOrNull('order_id') ?? '',
      carrier: r.strOrNull('carrier') ?? '',
      tracking: r.strOrNull('tracking') ?? '',
      status: r.strOrNull('status') ?? '',
      parcels: switch (r.json['parcel_ids']) {
        final List<dynamic> l => l.length,
        _ => 0,
      },
      city: to?.strOrNull('city') ?? '',
      country: to?.strOrNull('country') ?? '',
      cost: switch (r.json['cost']) {
        final num n when n > 0 => n,
        _ => null,
      },
      hasLabel: r.objOrNull('label') != null,
      trackingUrl: url?.scheme == 'https' ? url : null,
      shippedAt: r.timeOrNull('shipped_at'),
    );
  }

  static ReceiveResult decodeReceive(JsonReader r) {
    final p = r.objOrNull('parcel') ?? const JsonReader({});
    final rb = r.objOrNull('readback') ?? const JsonReader({});
    final c = rb.objOrNull('customer');
    return ReceiveResult(
      tracking: p.strOrNull('tracking') ?? '',
      status: p.strOrNull('status') ?? '',
      matched: r.flag('matched'),
      duplicate: r.flag('duplicate'),
      updated: r.flag('updated'),
      receivedAt: p.timeOrNull('received_at'),
      customerName: c?.strOrNull('name'),
      customerKinanId: c?.strOrNull('kinan_id'),
      item: rb.strOrNull('item'),
      shop: rb.strOrNull('shop'),
      orderRef: rb.strOrNull('order_ref'),
      parcelsReceived: rb.intOrNull('parcels_received') ?? 0,
      parcelsTotal: rb.intOrNull('parcels_total') ?? 0,
      location: rb.strOrNull('location'),
      weightG: _int(rb, 'weight_g'),
      next: rb.strOrNull('next'),
      inspectionOrderId: rb.strOrNull('inspection_order_id'),
    );
  }
}
