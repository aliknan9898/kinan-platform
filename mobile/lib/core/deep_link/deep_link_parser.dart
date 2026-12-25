// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'app_route.dart';

/// Turns untrusted input — an opened URL (Universal Link / App Link) or a notification's data — into an [AppRoute].
/// Allowlist only: unknown hosts, schemes, paths or malformed ids give `null` (the caller stays on / opens home).
/// Never navigates to an arbitrary path, never opens a WebView.
class DeepLinkParser {
  const DeepLinkParser();

  static const hosts = {'kinan.shop', 'www.kinan.shop'};
  static final _id = RegExp(r'^[A-Za-z0-9_-]{1,80}$');
  static final _group = RegExp(r'^GRP-[0-9A-Z]{4,12}$');
  static final _rma = RegExp(r'^RMA-[0-9A-F]{8}$');
  static final _tracking = RegExp(r'^[A-Za-z0-9-]{6,40}$');

  /// `https://kinan.shop/p/<id>`, `/s/<id>`, `/orders/<id>`, `/x/<id>[/<aisle>]`, `/shop/<id>`, `/deals`, `/shop`, `/`,
  /// and the shop's hash forms
  /// (`/#/p/<id>`, `/#/orders/<id>`). [Uri]s without a host are read as kinan.shop paths (notification `url`).
  AppRoute? parseUri(Uri uri) {
    if (uri.hasScheme && uri.scheme != 'https') return null;
    if (uri.host.isNotEmpty && !hosts.contains(uri.host.toLowerCase())) return null;
    if (uri.hasPort && uri.port != 443) return null;
    if (uri.userInfo.isNotEmpty) return null;
    var segments = uri.pathSegments.where((s) => s.isNotEmpty).toList();
    if (segments.isEmpty && uri.fragment.startsWith('/')) {
      segments = uri.fragment.split('?').first.split('/').where((s) => s.isNotEmpty).toList();
    }
    if (segments.isEmpty || (segments.length == 1 && segments.first == 'shop')) return const HomeRoute();
    if (segments.length == 1 && segments.first == 'deals') return const DealsRoute();
    // Departments and seasonal shops: `/x/<id>`, `/x/<id>/<aisle>`, and the share link `/shop/<id>`.
    if ((segments.first == 'x' && (segments.length == 2 || segments.length == 3)) || (segments.first == 'shop' && segments.length == 2)) {
      if (!segments.skip(1).every(_id.hasMatch)) return null;
      return CollectionRoute(segments[1], group: segments.length == 3 ? segments[2] : null);
    }
    if (segments.length != 2 || !_id.hasMatch(segments[1])) return null;
    return switch (segments[0]) {
      'p' => ProductRoute(segments[1]),
      's' => ShopRoute(segments[1]),
      'orders' => OrderRoute(segments[1]),
      _ => null,
    };
  }

  /// FCM data (strings): `kind` = group | tracking | rma | order | product (see backend src/services/system/fcm.js), with
  /// `url` as a fallback. Invalid ids → the next best valid route (e.g. the order), else null.
  AppRoute? parseNotification(Map<String, dynamic> data) {
    String? s(String key) {
      final v = data[key];
      return v is String && v.isNotEmpty ? v.trim() : null;
    }

    String? id(String key) {
      final v = s(key);
      return v != null && _id.hasMatch(v) ? v : null;
    }

    final orderId = id('order_id');
    final AppRoute? typed = switch (s('kind')) {
      'group' => _valid(s('group_code'), _group, (c) => ConsolidationGroupRoute(c, orderId: orderId)),
      'rma' => _valid(s('rma_code')?.toUpperCase(), _rma, (c) => ReturnRoute(c, orderId: orderId)),
      'tracking' when orderId != null => ShipmentTrackingRoute(
        orderId: orderId,
        carrier: parseCarrier(s('carrier')),
        trackingNumber: _valid(s('tracking_number'), _tracking, (t) => t),
      ),
      'order' when orderId != null => OrderRoute(orderId),
      'product' => _valid(s('listing_id'), _id, ProductRoute.new),
      _ => null,
    };
    if (typed != null) return typed;
    if (orderId != null) return OrderRoute(orderId);
    final url = s('url');
    if (url == null) return null;
    final uri = Uri.tryParse(url);
    return uri == null ? null : parseUri(uri);
  }

  static Carrier? parseCarrier(String? v) => switch (v?.toUpperCase()) {
    'EUB' => Carrier.eub,
    'SFC' => Carrier.sfc,
    '4PX' => Carrier.fourPx,
    _ => null,
  };

  static T? _valid<T>(String? v, RegExp re, T Function(String) make) => v != null && re.hasMatch(v) ? make(v) : null;
}
