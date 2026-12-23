// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/network/kinan_api_client.dart';
import '../domain/photo_search.dart';

class PhotoSearch implements PhotoRepository {
  PhotoSearch(this.api);
  final KinanApiClient api;
  static PhotoResult decode(JsonReader r) => (
    title: r.strOrNull('title') ?? '',
    image: r.strOrNull('image') ?? r.strings('images').firstOrNull,
    id: r.strOrNull('listing_id'),
    ref: r.strOrNull('ref'),
    price: r.numOrNull('price') == null ? null : r.moneyFromMajor('price', r.str('currency')),
    description: r.strOrNull('description') ?? r.strOrNull('reason'),
  );
  @override
  Future<PhotoResult> preview(String reference) => api.getObject(KinanPaths.imagePreview(reference), decode);
  @override
  Future<List<PhotoResult>> search(String image, String? small) async {
    final match = await api.postObject(KinanPaths.imageSearch, {'image': image, 'include_catalog': true}, (r) => r);
    var rows = match.objects('items');
    if (match.strOrNull('query') != null && !rows.any((r) => r.strOrNull('match') == 'exact')) {
      final more = await api.postObject(KinanPaths.imageProducts, {
        'search_image': small,
        for (final k in ['query', 'alternatives', 'criteria']) k: match.json[k],
      }, (r) => r.objects('items'));
      if (more.isNotEmpty) rows = more;
    }
    final pending = rows.where((r) => r.strOrNull('price_status') == 'pending' && !r.flag('importing')).map((r) => r.str('ref')).toList();
    final prices = <String, JsonReader>{};
    for (int i = 0; i < pending.length; i += 3) {
      final quotes = await api.postObject(KinanPaths.imageQuotes, {'refs': pending.skip(i).take(3).toList()}, (r) => r.objects('quotes'));
      for (final q in quotes) {
        prices[q.str('ref')] = q;
      }
    }
    return [
      for (final r in rows) decode(JsonReader({...r.json, ...?prices[r.strOrNull('ref')]?.json})),
    ];
  }
}
