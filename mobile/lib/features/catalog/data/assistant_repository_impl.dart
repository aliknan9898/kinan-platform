// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/network/kinan_api_client.dart';
import '../domain/assistant.dart';
import '../domain/product.dart';

class AssistantRepositoryImpl implements AssistantRepository {
  AssistantRepositoryImpl(this._api, this._card);
  final KinanApiClient _api;

  /// The catalogue's own product-card decoder: the assistant answers with the same cards as `GET /api/catalog`.
  final ProductCard Function(JsonReader) _card;

  /// The backend reads the last 8 messages of up to 600 characters each.
  static const maxTurns = 8, maxChars = 600;

  @override
  Future<AssistantAnswer> ask(List<AssistantTurn> turns, {required String currency, required String lang}) {
    final recent = turns.length > maxTurns ? turns.sublist(turns.length - maxTurns) : turns;
    return _api.postObject(KinanPaths.assistant, {
      'messages': [
        for (final m in recent)
          {'role': m.fromShopper ? 'user' : 'assistant', 'text': m.text.length > maxChars ? m.text.substring(0, maxChars) : m.text},
      ],
      'currency': currency,
      'lang': lang,
    }, (r) => (reply: r.strOrNull('reply') ?? '', products: r.objects('items').map(_card).toList()));
  }
}
