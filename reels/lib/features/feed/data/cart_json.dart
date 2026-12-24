// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../domain/taste.dart';

/// `/api/buyer/cart` and the phone's own copy use the same shape.
List<Map<String, dynamic>> cartToJson(List<CartLine> lines) => [
  for (final l in lines) {'listing_id': l.listingId, 'mp_sku_id': l.skuId, 'qty': l.qty, 'title': l.title},
];

List<CartLine> cartFromJson(Object? items) => [
  if (items is List)
    for (final j in items)
      if (j case {'listing_id': final String id} when id.isNotEmpty)
        CartLine(
          listingId: id,
          skuId: j['mp_sku_id'] is String ? j['mp_sku_id'] as String : '',
          qty: j['qty'] is num ? (j['qty'] as num).toInt().clamp(1, CartLine.maxQty) : 1,
          title: j['title'] is String ? j['title'] as String : '',
        ),
];
