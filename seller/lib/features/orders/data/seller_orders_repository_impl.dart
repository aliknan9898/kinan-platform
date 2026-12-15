// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/seller_paths.dart';
import '../domain/seller_order.dart';

/// Website `variantLabel()`: option text from a JSON list / object or "Colour:Blue;Size:L".
String? variantLabel(String? props) {
  if (props == null || props.trim().isEmpty) return null;
  try {
    final j = jsonDecode(props);
    String part(Object? x) => switch (x) {
      final Map<String, dynamic> m => '${m['value_name'] ?? m['value'] ?? m.values.join(' ')}',
      _ => '$x',
    };
    if (j is List) return j.map(part).join(' / ');
    if (j is Map<String, dynamic>) return j.values.join(' / ');
  } on FormatException {
    // Not JSON: "Colour:Blue;Size:L".
  }
  final parts = props.split(RegExp('[;,]')).map((p) => p.split(':').last.trim()).where((p) => p.isNotEmpty);
  final text = parts.join(' / ');
  return text.isEmpty ? null : text;
}

class SellerOrdersRepositoryImpl implements SellerOrdersRepository {
  SellerOrdersRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<SellerPage<SellerOrder>> page(int page) =>
      _api.getObject(SellerPaths.orders, (r) => decodePage(r, decodeOrder), query: {'page': page});

  static SellerPage<T> decodePage<T>(JsonReader r, T Function(JsonReader) item) => SellerPage(
    items: [for (final o in r.objects('items')) item(o)],
    page: r.intOrNull('page') ?? 1,
    pages: r.intOrNull('pages') ?? 1,
    total: r.intOrNull('total') ?? 0,
  );

  static SellerOrder decodeOrder(JsonReader r) {
    final currency = r.strOrNull('currency') ?? 'usd';
    Money m(JsonReader j, String k) => j.numOrNull(k) == null ? Money(0, currency.toUpperCase()) : j.moneyFromMajor(k, currency);
    final p = r.objOrNull('purchase');
    final parts = r.objects('purchases');
    return SellerOrder(
      parcels: [
        for (final part in parts.isEmpty && p != null ? [p] : parts)
          SellerParcel(
            part.strOrNull('status_label') ?? '',
            [
              for (final line in part.objects('logistics'))
                [line.strOrNull('carrier'), line.json['tracking']?.toString()].nonNulls.join(' '),
            ],
            [
              for (final event in part.objOrNull('track')?.objects('events') ?? <JsonReader>[])
                (event.timeOrNull('at'), event.strOrNull('text') ?? '', event.strOrNull('place') ?? ''),
            ],
            part.strOrNull('error'),
            (part.strOrNull('status') ?? '').contains('WAIT_BUYER_P') ? part.json['pay_deadline']?.toString() : null,
          ),
      ],
      id: r.str('id'),
      status: r.str('status'),
      statusLabel: r.strOrNull('status_label') ?? r.str('status'),
      placedAt: r.timeOrNull('created_at'),
      lines: [
        for (final l in r.objects('lines'))
          SellerOrderLine(
            title: l.strOrNull('title') ?? '',
            option: variantLabel(l.strOrNull('props')),
            qty: l.intOrNull('qty') ?? 1,
            price: m(l, 'price'),
            imageUrl: (l.strOrNull('image') ?? '').isEmpty ? null : l.strOrNull('image'),
          ),
      ],
      revenue: m(r, 'revenue'),
      costCny: r.numOrNull('cost_cny') == null ? null : r.moneyFromMajor('cost_cny', 'CNY'),
      purchaseStatuses: [for (final x in r.objects('purchases')) x.strOrNull('status') ?? ''],
      purchase: p == null
          ? null
          : SellerPurchase(
              direct: p.flag('direct'),
              manual: p.flag('manual'),
              status: p.strOrNull('status') ?? '',
              statusLabel: p.strOrNull('status_label') ?? '',
              error: (p.strOrNull('error') ?? '').isEmpty ? null : p.strOrNull('error'),
            ),
    );
  }

  @override
  Future<void> hide(String id) => _api.postObject(SellerPaths.hideOrder(id), null, (_) {});

  @override
  Future<int> hideSelected(List<String> ids) => _api.postObject(SellerPaths.hideOrders, {'ids': ids}, (r) => r.intOrNull('hidden') ?? 0);
  @override
  Future<int> hideCancelled() => _api.postObject(SellerPaths.hideCancelledOrders, null, (r) => r.intOrNull('hidden') ?? 0);

  static OrderMessage decodeMessage(JsonReader r) => OrderMessage(
    id: r.str('id'),
    fromSeller: r.strOrNull('from') == 'seller',
    name: r.strOrNull('name') ?? '',
    text: r.str('text'),
    at: r.timeOrNull('at'),
  );

  @override
  Future<List<OrderMessage>> messages(String orderId) => _api.getList(SellerPaths.orderMessages(orderId), decodeMessage);

  @override
  Future<OrderMessage> sendMessage(String orderId, String text, String idempotencyKey) =>
      _api.postObject(SellerPaths.orderMessages(orderId), {'text': text}, decodeMessage, idempotencyKey: idempotencyKey);
}
