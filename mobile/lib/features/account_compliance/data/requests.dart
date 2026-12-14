// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/network/kinan_api_client.dart';
import '../../cart_checkout/domain/cart_line.dart';
import '../domain/requests.dart';

class RequestApi implements RequestRepository {
  RequestApi(this.api);
  final KinanApiClient api;
  @override
  Future<List<ProductRequest>> list() => api.getList(
    KinanPaths.requests,
    (r) => (
      id: r.str('id'),
      title: r.strOrNull('title') ?? r.strOrNull('link') ?? r.strOrNull('note') ?? '',
      status: r.str('status'),
      reply: r.strOrNull('reply') ?? '',
      listing: r.strOrNull('listing_id'),
      quote: r.numOrNull('quote') == null ? null : r.moneyFromMajor('quote', r.str('currency')),
    ),
  );
  @override
  Future<void> create(RequestDraft draft, String key) => api.postObject(
    KinanPaths.requests,
    {
      'link': draft.link,
      'title': draft.title,
      'qty': draft.qty,
      'price_cny': draft.price,
      'country_code': draft.country,
      'variant': draft.variant,
      'note': draft.note,
    },
    (_) {},
    idempotencyKey: key,
  );
  @override
  Future<CartLine> accept(String id, String key) => api.postObject(
    KinanPaths.acceptRequest(id),
    {},
    (r) => CartLine(
      listingId: r.str('listing_id'),
      mpSkuId: r.str('mp_sku_id'),
      qty: r.intOrNull('qty') ?? 1,
      title: r.strOrNull('title') ?? '',
    ),
    idempotencyKey: key,
  );
}
