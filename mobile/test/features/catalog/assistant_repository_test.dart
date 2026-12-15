// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/money/money.dart';
import 'package:kinan_shop/features/catalog/data/assistant_repository_impl.dart';
import 'package:kinan_shop/features/catalog/data/catalog_repository_impl.dart';
import 'package:kinan_shop/features/catalog/domain/assistant.dart';

import '../../support/api_fixture.dart';
import '../../support/fake_http.dart';

void main() {
  AssistantRepositoryImpl repoFor(FakeAdapter adapter) {
    final api = kinanClient(adapter);
    return AssistantRepositoryImpl(api, CatalogRepositoryImpl(api).card);
  }

  test('ask: posts the conversation to /api/assistant and decodes the reply and catalogue cards', () async {
    final adapter = FakeAdapter(
      (o, _) => json(200, {
        'reply': 'Try this one.',
        'items': [
          {'id': 'l1', 'title': 'Lamp', 'currency': 'usd', 'min_price': 19.99, 'images': <Object>[]},
        ],
      }),
    );
    final answer = await repoFor(adapter).ask(
      [const AssistantTurn.user('hi'), const AssistantTurn.assistant('Hello!'), const AssistantTurn.user('a lamp')],
      currency: 'GBP',
      lang: 'ar',
    );

    final call = adapter.to('/api/assistant').single;
    expect(call.method, 'POST');
    expect(call.data, {
      'messages': [
        {'role': 'user', 'text': 'hi'},
        {'role': 'assistant', 'text': 'Hello!'},
        {'role': 'user', 'text': 'a lamp'},
      ],
      'currency': 'GBP',
      'lang': 'ar',
    });
    expect(answer.reply, 'Try this one.');
    expect(answer.products.single.id, 'l1');
    expect(answer.products.single.price, const Money(1999, 'USD'));
  });

  test('ask: only the last 8 messages, each cut to 600 characters (what the backend reads)', () async {
    final adapter = FakeAdapter((o, _) => json(200, {'reply': '', 'items': <Object>[]}));
    final long = 'x' * 900;
    await repoFor(adapter).ask(
      [for (var i = 0; i < 11; i++) i.isEven ? AssistantTurn.user('$i $long') : AssistantTurn.assistant('$i')],
      currency: 'EUR',
      lang: 'en',
    );

    final messages = (adapter.to('/api/assistant').single.data as Map<String, dynamic>)['messages'] as List<Object?>;
    expect(messages, hasLength(8));
    expect((messages.first as Map)['text'], '3');
    expect(((messages.last as Map)['text'] as String).length, 600);
  });
}
