// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart' show Options, ResponseType;

import '../error/api_exception.dart';
import '../money/money.dart';
import 'api_client.dart';
import 'interceptors/auth_interceptor.dart';
import 'interceptors/idempotency_interceptor.dart';

/// Every backend path the app calls, relative to the API base (`https://kinan.shop/api/`). One place to compare with
/// the backend (`src/server.js`, `src/routes/mobileV1.js`) and `docs/API_CONTRACT.md`.
abstract final class KinanPaths {
  // Shop configuration (FX display rates, Stripe publishable key, payment switch)
  static const configPublic = 'config/public';

  // Catalogue (public, guests included)
  static const catalog = 'catalog';
  static String product(String id) => 'catalog/${Uri.encodeComponent(id)}';
  static const shipStored = 'buyer/ship-stored';
  static const catalogMany = 'catalog/many';
  static String similar(String id) => 'catalog/${Uri.encodeComponent(id)}/similar';
  static String together(String id) => "catalog/${Uri.encodeComponent(id)}/together";
  static String reviews(String id) => 'catalog/${Uri.encodeComponent(id)}/reviews';
  static String questions(String id) => 'catalog/${Uri.encodeComponent(id)}/questions';
  static String delivery(String id) => 'catalog/${Uri.encodeComponent(id)}/delivery';
  static const categories = 'categories';
  static const countryConfirm = 'country/confirm';
  static const shippingQuote = 'shipping/quote';
  static const shops = 'shops';
  static String shop(String id) => 'shops/${Uri.encodeComponent(id)}';

  // Signed-in buyer: saved products, delivery address, profile
  static const wishlist = 'buyer/wishlist';
  static String wishlistItem(String listingId) => 'buyer/wishlist/${Uri.encodeComponent(listingId)}';
  static const addresses = 'buyer/addresses';
  static const profile = 'buyer/profile';
  static const password = 'buyer/password';
  static const kinanId = 'buyer/kinan-id';

  // Public order tracking (order reference + e-mail / tracking number)
  static const track = 'track';
  static const requests = "buyer/requests";
  static String acceptRequest(String id) => "$requests/${Uri.encodeComponent(id)}/accept";
  static const imageSearch = "search/image", imageProducts = "search/image/products", imageQuotes = "search/image/quotes";
  static const assistant = 'assistant';
  static String imagePreview(String ref) => "search/image/item/${Uri.encodeComponent(ref)}";

  // Versioned app API (/api/v1)
  static const estimateShipping = 'v1/checkout/estimate-shipping';
  static const cartCheck = 'cart/check';
  static String orderTracking(String orderId) => 'v1/orders/${Uri.encodeComponent(orderId)}/tracking';
  static const rmaUploads = 'v1/rma/uploads';
  static const rma = 'v1/rma';

  // The bell of each app, and the weekly offers message in it (Kinan Shop)
  static const notifications = 'notifications';
  static const notificationsRead = 'notifications/read';
  static const weeklyOffers = 'buyer/weekly-offers';

  // Orders and card payment (Stripe PaymentIntent of the order)
  static const hideOrders = 'buyer/orders/hide';
  static const buyerReviews = 'buyer/reviews';
  static String messages(String id) => '${order(id)}/messages';
  static String orderReviews(String id) => '${order(id)}/reviews';
  static String qc(String id) => '${order(id)}/qc';
  static String invoice(Uri origin, String id) => origin.resolve('/invoice/${Uri.encodeComponent(id)}.pdf').toString();
  static String order(String id) => 'buyer/orders/${Uri.encodeComponent(id)}';
  static String orderCancel(String id) => 'buyer/orders/${Uri.encodeComponent(id)}/cancel';
  static String cardPayment(String orderId) => 'buyer/orders/${Uri.encodeComponent(orderId)}/card-payment';
  static String confirmCard(String orderId) => 'buyer/orders/${Uri.encodeComponent(orderId)}/confirm-card';
  static const checkout = 'buyer/checkout';
  static const orders = 'buyer/orders';
}

/// Typed JSON access for the data layer: a field of the wrong type is a contract break and surfaces as
/// [ApiException] (code `BAD_RESPONSE`) instead of a crash somewhere in the UI.
extension type const JsonReader(Map<String, dynamic> json) {
  static Never _bad(String field) => throw ApiException(ApiErrorKind.unknown, code: 'BAD_RESPONSE', message: 'Unexpected answer ($field)');

  String str(String k) => switch (json[k]) {
    final String v when v.isNotEmpty => v,
    _ => _bad(k),
  };
  String? strOrNull(String k) => switch (json[k]) {
    final String v when v.isNotEmpty => v,
    _ => null,
  };
  int integer(String k) => switch (json[k]) {
    final num v when v == v.roundToDouble() => v.toInt(),
    _ => _bad(k),
  };
  int? intOrNull(String k) => switch (json[k]) {
    final num v when v == v.roundToDouble() => v.toInt(),
    _ => null,
  };
  double? numOrNull(String k) => switch (json[k]) {
    final num v => v.toDouble(),
    _ => null,
  };
  bool flag(String k) => json[k] == true;
  JsonReader? objOrNull(String k) => switch (json[k]) {
    final Map<String, dynamic> m => JsonReader(m),
    _ => null,
  };
  List<JsonReader> objects(String k) => switch (json[k]) {
    final List<dynamic> l => [
      for (final e in l)
        if (e is Map<String, dynamic>) JsonReader(e),
    ],
    null => const [],
    _ => _bad(k),
  };
  List<String> strings(String k) => switch (json[k]) {
    final List<dynamic> l => [
      for (final e in l)
        if (e is String) e,
    ],
    _ => const [],
  };

  /// `{k}_minor` + currency → [Money].
  Money money(String minorKey, String currency) => Money(integer(minorKey), currency.toUpperCase());

  /// A legacy major-unit number (`price: 12.5`) → [Money].
  Money moneyFromMajor(String k, String currency) => switch (json[k]) {
    final num v => Money.fromMajor(v, currency),
    _ => _bad(k),
  };

  /// Milliseconds since the epoch (the backend's timestamps) → UTC [DateTime].
  DateTime? timeOrNull(String k) => switch (json[k]) {
    final num v when v > 0 => DateTime.fromMillisecondsSinceEpoch(v.toInt(), isUtc: true),
    final String v => DateTime.tryParse(v)?.toUtc(),
    _ => null,
  };
}

/// The typed client the feature repositories use: [KinanPaths] + JSON-object answers decoded through [JsonReader].
class KinanApiClient {
  KinanApiClient(this._api);
  final ApiClient _api;

  Future<List<int>> bytes(String path) =>
      _api.get<List<int>>(path, options: Options(responseType: ResponseType.bytes, followRedirects: false));
  Future<T> getObject<T>(String path, T Function(JsonReader r) decode, {Map<String, dynamic>? query}) async =>
      decode(JsonReader(_object(await _api.get<Object?>(path, query: query))));

  /// [credentialCheck]: a 401 means "the password typed is wrong", not "the session ended" (no refresh, no sign-out).
  Future<T> postObject<T>(
    String path,
    Object? body,
    T Function(JsonReader r) decode, {
    String? idempotencyKey,
    bool credentialCheck = false,
  }) async {
    var options = idempotencyKey == null ? null : _withKey(idempotencyKey);
    if (credentialCheck) {
      options = (options ?? Options()).copyWith(extra: {...?options?.extra, AuthInterceptor.authIsCredentialCheck: true});
    }
    return decode(JsonReader(_object(await _api.post<Object?>(path, data: body, options: options))));
  }

  Future<T> patchObject<T>(String path, Object? body, T Function(JsonReader r) decode) async =>
      decode(JsonReader(_object(await _api.patch<Object?>(path, data: body))));

  Future<T> putObject<T>(String path, Object? body, T Function(JsonReader r) decode) async =>
      decode(JsonReader(_object(await _api.put<Object?>(path, data: body))));

  Future<T> deleteObject<T>(String path, T Function(JsonReader r) decode) async =>
      decode(JsonReader(_object(await _api.delete<Object?>(path))));

  /// A user-repeated action (retry after an error) sends the same key, so the backend can return the first result.
  /// For routes that answer a JSON array (e.g. `GET /api/buyer/orders`); non-object entries are skipped.
  Future<List<T>> getList<T>(String path, T Function(JsonReader r) decode, {Map<String, dynamic>? query}) async {
    final body = await _api.get<Object?>(path, query: query);
    if (body is! List<dynamic>) throw const ApiException(ApiErrorKind.unknown, code: 'BAD_RESPONSE', message: 'Unexpected answer');
    return [
      for (final e in body)
        if (e is Map<String, dynamic>) decode(JsonReader(e)),
    ];
  }

  static Options _withKey(String key) => Options(headers: {IdempotencyInterceptor.header: key});

  static Map<String, dynamic> _object(Object? body) => switch (body) {
    final Map<String, dynamic> m => m,
    _ => throw const ApiException(ApiErrorKind.unknown, code: 'BAD_RESPONSE', message: 'Unexpected answer'),
  };
}
