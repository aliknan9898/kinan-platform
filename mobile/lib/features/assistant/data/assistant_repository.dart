// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/error/api_exception.dart';
import '../../../core/network/kinan_api_client.dart';
import '../domain/assistant.dart';

class AssistantDataSource {
  const AssistantDataSource(this.api, this.origin);
  final KinanApiClient api;
  final Uri origin;

  Future<AssistantMessage> chat(List<AssistantMessage> messages, {required String currency, required String lang, required String key}) =>
      api.postObject(
        KinanPaths.assistant,
        {
          'messages': [
            for (final m in messages) {'role': m.role.name, 'text': m.text},
          ],
          'currency': currency,
          'lang': lang,
        },
        _decode,
        idempotencyKey: key,
        receiveTimeout: const Duration(seconds: 120),
      );

  AssistantMessage _decode(JsonReader r) {
    // The backend returns catalogue prices in the sale currency, not the requested display currency.
    if (r.json['items'] is! List) throw const ApiException(ApiErrorKind.unknown, code: 'BAD_RESPONSE');
    final items = r.objects('items');
    if (items.length != (r.json['items'] as List).length) throw const ApiException(ApiErrorKind.unknown, code: 'BAD_RESPONSE');
    return AssistantMessage(AssistantRole.assistant, r.str('reply'), items: items.map(_item).toList(growable: false));
  }

  AssistantItem _item(JsonReader r) => AssistantItem(
    id: r.str('id'),
    title: r.str('title'),
    titleAr: r.strOrNull('title_ar'),
    price: r.moneyFromMajor('min_price', r.strOrNull('currency') ?? 'USD'),
    why: r.strOrNull('why'),
    imageUrl: _image(r.strings('images').firstOrNull),
  );

  String? _image(String? value) {
    if (value == null || value.isEmpty || value.startsWith('//')) return null;
    final uri = Uri.tryParse(value);
    if (uri == null) return null;
    final absolute = uri.hasScheme
        ? uri
        : value.startsWith('/')
        ? origin.resolveUri(uri)
        : null;
    return absolute != null && absolute.scheme == 'https' && absolute.host.isNotEmpty && absolute.userInfo.isEmpty
        ? absolute.toString()
        : null;
  }
}

class AssistantRepositoryImpl implements AssistantRepository {
  const AssistantRepositoryImpl(this.source);
  final AssistantDataSource source;

  @override
  Future<AssistantMessage> chat(List<AssistantMessage> messages, {required String currency, required String lang, required String key}) =>
      source.chat(messages, currency: currency, lang: lang, key: key);
}
