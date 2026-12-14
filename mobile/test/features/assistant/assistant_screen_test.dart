// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/di/providers.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/features/assistant/assistant_module.dart';
import 'package:kinan_shop/features/assistant/domain/assistant.dart';
import 'package:kinan_shop/features/catalog/catalog_module.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

void main() {
  const input = Key('assistant.input');
  const send = Key('assistant.send');
  const consent = Key('assistant.consent');
  const loading = Key('assistant.loading');
  const product = Key('assistant.product.lst_assistant');
  const path = '/api/assistant';
  const item = {
    'id': 'lst_assistant',
    'title': 'Desk lamp',
    'title_ar': 'مصباح مكتب',
    'min_price': 20,
    'currency': 'USD',
    'why': 'A useful gift',
  };

  Future<TestApp> start(WidgetTester tester, FutureOr<ResponseBody> Function(RequestOptions o) handler, {String lang = 'en'}) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final app = TestApp((o, _) {
      if (o.uri.path == path) return handler(o);
      if (o.uri.path == '/api/config/public') {
        return json(200, {
          'currency': 'USD',
          'fx': {
            'base': 'USD',
            'rates': {'GBP': 0.8, 'EUR': 0.9},
          },
        });
      }
      return json(200, {'items': <Object>[]});
    });
    addTearDown(app.dispose);
    app.container.read(appLanguageProvider.notifier).set(lang);
    app.container.read(chosenCurrencyProvider.notifier).choose('GBP');
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('topbar.assistant')));
    await tester.pumpAndSettle();
    return app;
  }

  Future<void> allow(WidgetTester tester) async {
    await tester.tap(find.byKey(consent));
    await tester.pumpAndSettle();
  }

  Future<void> ask(WidgetTester tester, String text) async {
    await tester.enterText(find.byKey(input), text);
    await tester.tap(find.byKey(send));
    await tester.pump();
  }

  testWidgets('guest chat: consent, loading, multi-turn payload, price and product navigation', (tester) async {
    final first = Completer<ResponseBody>();
    var calls = 0;
    final app = await start(tester, (_) {
      calls++;
      return calls == 1 ? first.future : json(200, {'reply': 'Second answer', 'items': <Object>[]});
    });
    expect(find.byKey(input), findsNothing, reason: 'disclose external AI before sending');
    expect(app.adapter.to(path), isEmpty);
    await allow(tester);
    await ask(tester, 'A lamp');
    expect(find.byKey(loading), findsOneWidget);
    expect(find.text('A lamp'), findsOneWidget);
    first.complete(
      json(200, {
        'reply': 'Here is a gift',
        'items': [item],
      }),
    );
    await tester.pumpAndSettle();
    expect(find.text('Here is a gift'), findsOneWidget);
    expect(find.text('Desk lamp'), findsOneWidget);
    expect(find.text('£16.00'), findsOneWidget);
    expect(app.adapter.to(path).single.data, {
      'messages': [
        {'role': 'user', 'text': 'A lamp'},
      ],
      'currency': 'GBP',
      'lang': 'en',
    });
    await ask(tester, 'Any other ideas?');
    await tester.pumpAndSettle();
    expect(app.adapter.to(path).last.data, {
      'messages': [
        {'role': 'user', 'text': 'A lamp'},
        {'role': 'assistant', 'text': 'Here is a gift'},
        {'role': 'user', 'text': 'Any other ideas?'},
      ],
      'currency': 'GBP',
      'lang': 'en',
    });
    expect(find.text('Second answer'), findsOneWidget);
    await tester.ensureVisible(find.byKey(product));
    await tester.tap(find.byKey(product));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/catalog/lst_assistant'), isNotEmpty);
  });

  for (final (status, lang, message) in [
    (503, 'ar', 'مساعد التسوق غير متاح حالياً. يرجى المحاولة لاحقاً.'),
    (429, 'en', 'Too many requests. Please try again in a few minutes.'),
  ]) {
    testWidgets('localized $status ($lang), no automatic POST retry', (tester) async {
      final app = await start(tester, (_) => json(status, {'error': 'private provider detail'}), lang: lang);
      await allow(tester);
      if (lang == 'ar') {
        expect(Directionality.of(tester.element(find.byKey(input))), TextDirection.rtl);
      }
      await ask(tester, 'Test question');
      await tester.pumpAndSettle();
      expect(find.text(message), findsOneWidget);
      expect(find.text('private provider detail'), findsNothing);
      expect(app.adapter.to(path).length, 1);
      expect((app.adapter.to(path).single.data as Map)['lang'], lang);
      final first = app.adapter.to(path).single;
      final key = first.headers.entries.firstWhere((e) => e.key.toLowerCase() == 'idempotency-key').value;
      await tester.tap(find.byKey(const Key('assistant.retry')));
      await tester.pumpAndSettle();
      expect(app.adapter.to(path).length, 2);
      final retry = app.adapter.to(path).last;
      expect(retry.data, first.data);
      expect(retry.headers.entries.firstWhere((e) => e.key.toLowerCase() == 'idempotency-key').value, key);
    });
  }

  testWidgets('changing account discards a signed-in chat', (tester) async {
    final app = await start(tester, (_) => json(200, {'reply': 'Private test reply', 'items': <Object>[]}));
    await app.container.read(sessionProvider.notifier).signedIn(const SessionUser(id: 'test', email: '', name: 'Test', role: 'buyer'));
    await tester.pumpAndSettle();
    await allow(tester);
    await ask(tester, 'My question');
    await tester.pumpAndSettle();
    expect(find.text('Private test reply'), findsOneWidget);
    app.container.read(sessionProvider.notifier).becameGuest();
    await tester.pumpAndSettle();
    expect(find.text('Private test reply'), findsNothing);
    expect(find.byKey(consent), findsOneWidget);
  });

  test('repository decodes major units and caps the context to eight messages', () async {
    final app = TestApp(
      (_, _) => json(200, {
        'reply': 'Answer',
        'items': [item],
      }),
    );
    addTearDown(app.dispose);
    final ask = AskAssistant(app.container.read(assistantRepositoryProvider));
    final messages = List.generate(11, (i) => AssistantMessage(i.isEven ? AssistantRole.user : AssistantRole.assistant, 'message $i'));
    final reply = await ask(messages, currency: 'EUR', lang: 'ar', key: 'fake-request-id');
    expect(reply.items.single.price.minor, 2000);
    expect(reply.items.single.price.currency, 'USD');
    final sent = (app.adapter.to(path).single.data as Map)['messages'] as List;
    expect(sent, hasLength(8));
    expect(sent.last, {'role': 'user', 'text': 'message 10'});
  });
}
