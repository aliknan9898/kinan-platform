// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/ship_paths.dart';
import '../../../core/ship_terms.dart';
import '../domain/booking.dart';

class BookingsRepositoryImpl implements BookingsRepository {
  BookingsRepositoryImpl({required this.api, required this.dio});
  final KinanApiClient api;

  /// The app's one Dio, for the two downloads: a label can be a redirect to the carrier's own copy, which is
  /// opened in the browser instead of being followed with the session header.
  final Dio dio;

  @override
  Future<(Booking, String)> create(BookingRequest request) async {
    try {
      return await api.postObject(ShipPaths.bookings, request.toJson(), (r) => (decode(r), r.str('token')));
    } on ApiException catch (e) {
      final details = e.details;
      if (e.kind == ApiErrorKind.validation && details is Map) {
        throw BookingRejected({
          for (final MapEntry(:key, :value) in details.entries)
            if (value is String) '$key': value,
        }, e.message ?? '');
      }
      rethrow;
    }
  }

  @override
  Future<Booking> view(String ref, String token) => api.getObject(ShipPaths.booking(ref), decode, query: {'t': token});

  @override
  Future<Booking> demoPay(String ref, String token) => api.postObject(ShipPaths.demoPay(ref), {'t': token}, decode);

  @override
  Future<Booking> cancel(String ref, String token) => api.postObject(ShipPaths.cancel(ref), {'t': token}, decode);

  @override
  Future<ShipDocument> label(String ref, String token) => _download(ShipPaths.label(ref), {'t': token}, 'Kinan-Ship-label-$ref.pdf');

  @override
  Future<ShipDocument> invoice(String ref, String token, String language) =>
      _download(ShipPaths.invoice(ref), {'t': token, 'lang': language == 'ar' ? 'ar' : 'en'}, 'Kinan-Ship-invoice-$ref.pdf');

  Future<ShipDocument> _download(String path, Map<String, dynamic> query, String fileName) async {
    try {
      final r = await dio.get<List<int>>(
        path,
        queryParameters: query,
        options: Options(responseType: ResponseType.bytes, followRedirects: false, validateStatus: (s) => s != null && s < 400),
      );
      final location = r.headers.value('location');
      if (r.statusCode != null && r.statusCode! >= 300) {
        final url = location == null ? null : Uri.tryParse(location);
        if (url == null || url.scheme != 'https') {
          throw const ApiException(ApiErrorKind.unknown, code: 'BAD_RESPONSE', message: 'Unexpected answer');
        }
        return LinkDocument(url);
      }
      return PdfDocument(r.data ?? const [], fileName);
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }

  static Booking decode(JsonReader r) {
    final tracking = r.objOrNull('tracking');
    final track = r.objOrNull('track');
    return Booking(
      ref: r.str('ref'),
      status: r.str('status'),
      statusLabel: r.strOrNull('status_label') ?? '',
      carrier: r.strOrNull('carrier') ?? '',
      service: r.strOrNull('service') ?? '',
      daysMin: r.intOrNull('days_min') ?? 0,
      daysMax: r.intOrNull('days_max') ?? 0,
      currency: r.strOrNull('currency') ?? 'EUR',
      shippingMinor: r.intOrNull('shipping_minor') ?? 0,
      dutiesTaxesMinor: r.intOrNull('duties_taxes_minor') ?? 0,
      priceMinor: r.integer('price_minor'),
      fromCity: r.objOrNull('from')?.strOrNull('city') ?? '',
      toCity: r.objOrNull('to')?.strOrNull('city') ?? '',
      demo: r.flag('demo'),
      payUrl: r.strOrNull('pay_url'),
      demoPayment: r.flag('demo_payment'),
      trackingCarrier: tracking?.strOrNull('carrier'),
      trackingNumbers: tracking?.strings('numbers') ?? const [],
      trackingUrl: tracking?.strOrNull('url'),
      labelAvailable: r.flag('label_available'),
      invoiceAvailable: r.flag('invoice_available'),
      pickupConfirmation: r.objOrNull('pickup')?.strOrNull('confirmation'),
      cancelRequested: r.flag('cancel_requested'),
      trackStage: track?.strOrNull('stage'),
      terms: ShipTerms.decode(r.objOrNull('terms')),
      events: [
        for (final e in track?.objects('events') ?? const <JsonReader>[])
          if (e.timeOrNull('at') case final at?) TrackEvent(at: at, text: e.strOrNull('text') ?? '', place: e.strOrNull('place')),
      ],
    );
  }
}
