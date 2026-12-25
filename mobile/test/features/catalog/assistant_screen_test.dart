// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart' show ResponseBody;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/app.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

void main() {
  /// [assistant] answers `POST /api/assistant`; every other route gets an empty, valid answer.
  Future<TestApp> start(
    WidgetTester tester,
    ResponseBody Function(Map<String, dynamic> body) assistant, {
    bool aiConsent = true,
    String language = 'en',
    bool reportFails = false,
  }) async {
    final app = TestApp(
      (o, _) {
        final route = '${o.method} ${o.uri.path}';
        if (route == 'POST /api/reports') return reportFails ? json(404, {'error': 'Not found'}) : json(200, {'ok': true});
        if (route == 'POST /api/assistant') return assistant(o.data as Map<String, dynamic>);
        if (route == 'GET /api/catalog') return json(200, {'total': 0, 'items': <Object>[]});
        if (route == 'GET /api/config/public') {
          return json(200, {
            'fx': {
              'base': 'USD',
              'rates': {'EUR': 0.9, 'GBP': 0.8},
            },
          });
        }
        return json(200, {'items': <Object>[]});
      },
      aiConsent: aiConsent,
      language: language,
    );
    addTearDown(app.dispose);
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('search.assistant')));
    await tester.pumpAndSettle();
    return app;
  }

  Future<void> say(WidgetTester tester, String text) async {
    await tester.enterText(find.byKey(const Key('assistant.field')), text);
    await tester.tap(find.byKey(const Key('assistant.send')));
    await tester.pumpAndSettle();
  }

  testWidgets('a guest asks the assistant and sees its reply and the products it picked', (tester) async {
    final app = await start(
      tester,
      (_) => json(200, {
        'reply': 'Here are two lamps your mum may like.',
        'items': [
          {'id': 'lst_1', 'title': 'Desk lamp', 'currency': 'USD', 'min_price': 20, 'images': <Object>[]},
          {'id': 'lst_2', 'title': 'Reading lamp', 'currency': 'USD', 'min_price': 25, 'images': <Object>[]},
        ],
        'searches': ['desk lamp'],
      }),
    );
    expect(find.text('Shopping assistant'), findsWidgets);

    await say(tester, '  a lamp for my mum under 30  ');

    expect(find.text('a lamp for my mum under 30'), findsOneWidget);
    expect(find.text('Here are two lamps your mum may like.'), findsOneWidget);
    expect(find.text('Desk lamp'), findsOneWidget);
    expect(find.text('Reading lamp'), findsOneWidget);
    final body = app.adapter.to('/api/assistant').single.data as Map<String, dynamic>;
    expect(body['messages'], [
      {'role': 'user', 'text': 'a lamp for my mum under 30'},
    ]);
    expect(body['lang'], 'en');
    expect(body['currency'], isA<String>());
    expect(body.containsKey('api_key'), isFalse);
  });

  testWidgets('the conversation is sent again with each new message', (tester) async {
    var n = 0;
    final app = await start(tester, (_) => json(200, {'reply': 'Answer ${++n}', 'items': <Object>[]}));

    await say(tester, 'hello');
    await say(tester, 'something for the garden');

    expect(find.text('Answer 1'), findsOneWidget);
    expect(find.text('Answer 2'), findsOneWidget);
    final last = app.adapter.to('/api/assistant').last.data as Map<String, dynamic>;
    expect(last['messages'], [
      {'role': 'user', 'text': 'hello'},
      {'role': 'assistant', 'text': 'Answer 1'},
      {'role': 'user', 'text': 'something for the garden'},
    ]);
  });

  testWidgets('nothing is sent to the AI before the shopper agrees; the answer is remembered', (tester) async {
    final app = await start(tester, (_) => json(200, {'reply': 'Hello', 'items': <Object>[]}), aiConsent: false);
    await say(tester, 'a lamp');
    expect(find.byKey(const Key('ai.consent')), findsOneWidget);
    expect(find.textContaining('OpenAI, Anthropic or Google. Do not include'), findsOneWidget);
    await tester.tap(find.byKey(const Key('ai.consent.privacy')));
    await tester.pumpAndSettle();
    expect(app.sitePages, ['/privacy']);
    await tester.tap(find.byKey(const Key('ai.consent.cancel')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/assistant'), isEmpty);
    expect(app.preferences.values, isNot(contains('kinan_ai_ok')));
    expect(find.text('a lamp'), findsOneWidget, reason: 'what was typed stays in the box');

    await tester.tap(find.byKey(const Key('assistant.send')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('ai.consent.agree')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/assistant'), hasLength(1));
    expect(app.preferences.values['kinan_ai_ok'], '1');
    await say(tester, 'and a table');
    expect(find.byKey(const Key('ai.consent')), findsNothing);
    expect(app.adapter.to('/api/assistant'), hasLength(2));
  });

  testWidgets('an answer can be reported, in Arabic too', (tester) async {
    final app = await start(tester, (_) => json(200, {'reply': 'Bad answer', 'items': <Object>[]}), language: 'ar');
    expect(find.byKey(const Key('assistant.aiNote')), findsOneWidget);
    expect(find.byKey(const Key('assistant.report')), findsNothing, reason: 'nothing to report yet');
    await say(tester, 'مصباح');
    expect(tester.getSize(find.byKey(const Key('assistant.report'))).height, greaterThanOrEqualTo(48));
    await tester.tap(find.byKey(const Key('assistant.report')));
    await tester.pumpAndSettle();
    expect(find.text('الإبلاغ عن هذا المحتوى'), findsOneWidget);
    await tester.tap(find.byKey(const Key('report.misleading')));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byKey(const Key('report.send')));
    await tester.tap(find.byKey(const Key('report.send')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/reports').single.data, {'kind': 'assistant', 'reason': 'misleading', 'text': 'Bad answer'});
    expect(find.text('شكرًا لك. سيراجعه فريقنا.'), findsOneWidget);
  });

  testWidgets('a report the server did not take says so and stays open', (tester) async {
    await start(tester, (_) => json(200, {'reply': 'Bad answer', 'items': <Object>[]}), reportFails: true);
    await say(tester, 'lamp');
    await tester.tap(find.byKey(const Key('assistant.report')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('report.spam')));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byKey(const Key('report.send')));
    await tester.tap(find.byKey(const Key('report.send')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('report.error')), findsOneWidget);
  });

  testWidgets('a blank message sends nothing', (tester) async {
    final app = await start(tester, (_) => json(200, {'reply': 'x', 'items': <Object>[]}));
    await say(tester, '   ');
    expect(app.adapter.to('/api/assistant'), isEmpty);
  });

  testWidgets('assistant switched off: the server message shows, and retry asks again', (tester) async {
    var off = true;
    final app = await start(
      tester,
      (_) => off
          ? json(503, {'error': 'The shopping assistant is not available right now'})
          : json(200, {'reply': 'Back again!', 'items': <Object>[]}),
    );

    await say(tester, 'a lamp');
    expect(find.byKey(const Key('assistant.error')), findsOneWidget);
    expect(find.text('The shopping assistant is not available right now'), findsOneWidget);

    off = false;
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(find.text('Back again!'), findsOneWidget);
    expect(find.byKey(const Key('assistant.error')), findsNothing);
    expect(
      app.adapter.to('/api/assistant').last.data,
      containsPair('messages', [
        {'role': 'user', 'text': 'a lamp'},
      ]),
    );
  });
}
