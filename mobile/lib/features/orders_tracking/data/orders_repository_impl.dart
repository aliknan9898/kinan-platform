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
      hold: r.flag("hold"),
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

  @override
  Future<void> hide(List<String> ids, String key) => _api.postObject(KinanPaths.hideOrders, {"ids": ids}, (_) {}, idempotencyKey: key);
  static OrderDetail decodeDetail(JsonReader r) {
    final currency = r.str('currency');
    Money m(JsonReader j, String k) => j.numOrNull(k) == null ? Money(0, currency.toUpperCase()) : j.moneyFromMajor(k, currency);
    final a = r.objOrNull('shipping_address');
    String? nz(String? v) => (v ?? '').trim().isEmpty ? null : v;
    final q = r.objOrNull("qc");
    return OrderDetail(
      hold: r.flag("hold"),
      until: r.timeOrNull("hold_until"),
      allDirect: r.flag("all_direct"),
      number: r.objOrNull("tracking")?.strOrNull("number"),
      timeline: {for (final e in r.objects("timeline")) e.str("event"): e.timeOrNull("at")},
      inspection: q == null
          ? null
          : (
              requested: q.flag("requested"),
              photos: q.intOrNull("photos") ?? 0,
              revision: q.intOrNull("revision") ?? 0,
              review: q.strOrNull("review") ?? "",
              note: q.strOrNull("note") ?? "",
            ),
      direct: [
        for (final d in r.objects("direct"))
          (
            state: d.strOrNull("state") ?? d.strOrNull("status") ?? "",
            label: d.strOrNull("label") ?? "",
            items: d.strings("items"),
            tracking: [
              for (final t in d.objects("tracking"))
                (carrier: t.strOrNull("carrier") ?? "", number: t.strOrNull("number") ?? "", url: t.strOrNull("url") ?? ""),
            ],
          ),
      ],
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

class OrderActionsImpl implements OrderActions {
  OrderActionsImpl(this.api, this.origin);
  final KinanApiClient api;
  final Uri origin;
  @override
  Future<int> shipStored(String key) =>
      api.postObject(KinanPaths.shipStored, const <String, Object?>{}, (r) => r.intOrNull('released') ?? 0, idempotencyKey: key);
  @override
  Future<Conversation> messages(String id) => api.getObject(
    KinanPaths.messages(id),
    (r) => (
      shops: {for (final s in r.objects('shops')) s.str('id'): s.str('name')},
      messages: [for (final m in r.objects('messages')) (name: m.strOrNull('name') ?? '', text: m.str('text'))],
    ),
  );
  @override
  Future<Set<String>> reviewed(String id) async =>
      (await api.getList(KinanPaths.buyerReviews, (r) => r.str('order_id') == id ? r.str('listing_id') : null)).nonNulls.toSet();
  @override
  Future<List<int>> photo(String id, int index, int revision) => api.bytes('${KinanPaths.qc(id)}/$index?v=$revision');
  @override
  Future<List<int>> invoice(String id) => api.bytes(KinanPaths.invoice(origin, id));
  @override
  Future<void> send(String id, String thread, String text, String key) =>
      api.postObject(KinanPaths.messages(id), {'thread': thread, 'text': text}, (_) {}, idempotencyKey: key);
  @override
  Future<void> decide(String id, int revision, bool ok, String note, String key) =>
      api.postObject(KinanPaths.qc(id), {'revision': revision, 'ok': ok, if (!ok) 'note': note}, (_) {}, idempotencyKey: key);
  @override
  Future<void> review(String id, String listing, int rating, String text, List<String> photos, String key) => api.postObject(
    KinanPaths.orderReviews(id),
    {'listing_id': listing, 'rating': rating, 'text': text, 'photos': photos},
    (_) {},
    idempotencyKey: key,
  );
}
