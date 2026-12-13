// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';
import '../../../core/network/kinan_api_client.dart';
import '../domain/order_summary.dart';

/// `GET /api/buyer/orders` → a JSON array of buyer order views. Money arrives in major units of `currency`.
class OrdersRepositoryImpl implements OrdersRepository {
  OrdersRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<List<OrderSummary>> list() => _api.getList(KinanPaths.orders, (r) {
    final lines = r.objects('lines');
    return OrderSummary(
      id: r.str('id'),
      status: r.str('status'),
      statusLabel: r.strOrNull('status_label'),
      total: r.moneyFromMajor('total', r.str('currency')),
      itemCount: lines.fold(0, (n, l) => n + (l.intOrNull('qty') ?? 1)),
      placedAt: r.timeOrNull('created_at'),
      firstTitle: lines.isEmpty ? null : lines.first.strOrNull('title'),
      imageUrl: lines.map((l) => l.strOrNull('image')).nonNulls.where((u) => u.isNotEmpty).firstOrNull,
      moreLines: lines.isEmpty ? 0 : lines.length - 1,
    );
  });

  @override
  Future<OrderDetail> detail(String id) => _api.getObject(KinanPaths.order(id), decodeDetail);

  @override
  Future<void> cancel(String id) => _api.postObject(KinanPaths.orderCancel(id), const <String, Object?>{}, (_) {});

  static OrderDetail decodeDetail(JsonReader r) {
    final currency = r.str('currency');
    Money m(JsonReader j, String k) => j.numOrNull(k) == null ? Money(0, currency.toUpperCase()) : j.moneyFromMajor(k, currency);
    final a = r.objOrNull('shipping_address');
    String? nz(String? v) => (v ?? '').trim().isEmpty ? null : v;
    return OrderDetail(
      id: r.str('id'),
      status: r.str('status'),
      lines: [
        for (final l in r.objects('lines'))
          OrderLine(
            listingId: l.strOrNull('listing_id'),
            title: l.strOrNull('title') ?? '',
            option: nz(l.strOrNull('props')),
            qty: l.intOrNull('qty') ?? 1,
            price: m(l, 'price'),
            imageUrl: nz(l.strOrNull('image')),
          ),
      ],
      subtotal: m(r, 'subtotal'),
      shippingFee: m(r, 'shipping_fee'),
      discount: m(r, 'discount'),
      total: m(r, 'total'),
      couponCode: nz(r.strOrNull('coupon_code')),
      placedAt: r.timeOrNull('created_at'),
      address: a == null
          ? null
          : OrderAddress(
              name: a.strOrNull('name') ?? '',
              line1: a.strOrNull('line1') ?? '',
              line2: nz(a.strOrNull('line2')),
              city: a.strOrNull('city') ?? '',
              postalCode: nz(a.strOrNull('postal_code')),
              country: a.strOrNull('country') ?? '',
              phone: nz(a.strOrNull('phone')),
            ),
    );
  }
}
