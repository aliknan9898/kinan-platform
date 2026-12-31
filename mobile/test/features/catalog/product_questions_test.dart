// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/ui/shell_tab.dart';
import 'package:kinan_shop/features/catalog/presentation/product_screen.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

void main() {
  const path = '/api/catalog/lst_qa1/questions';
  late List<Map<String, Object?>> questions;
  late bool refuse;

  Future<TestApp> open(WidgetTester t, {bool signedIn = true, bool aiConsent = true}) async {
    refuse = false;
    questions = [
      {'question': 'Is it washable?', 'answer': 'Yes, at 30 °C.', 'by': 'ai'},
      {'question': 'Does it have a zip?', 'answer': null, 'by': null},
    ];
    final app = TestApp((o, _) {
      if (o.uri.path == path) {
        if (o.method == 'POST') {
          if (refuse) return json(400, {'error': 'Please ask about the product or its delivery'});
          questions.insert(0, {'question': (o.data as Map)['question'], 'answer': 'Linen.', 'by': 'kinan'});
          return json(200, questions.first);
        }
        return json(200, {'questions': questions});
      }
      if (o.uri.path == '/api/catalog/lst_qa1') {
        return json(200, jsonDecode(File('test/fixtures/qa/product_qa1.json').readAsStringSync()) as Object);
      }
      return json(200, {'items': <Object>[], 'reviews': <Object>[], 'count': 0});
    }, aiConsent: aiConsent);
    addTearDown(app.dispose);
    if (signedIn) {
      await app.container
          .read(sessionProvider.notifier)
          .signedIn(const SessionUser(id: 'u1', email: 'a@example.test', name: 'A', role: 'buyer'));
    }
    await t.binding.setSurfaceSize(const Size(400, 2400));
    addTearDown(() => t.binding.setSurfaceSize(null));
    await t.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await t.pumpAndSettle();
    t.state<NavigatorState>(find.byType(Navigator).first).push(ProductScreen.route('lst_qa1'));
    await t.pumpAndSettle();
    return app;
  }

  Iterable<Object?> asked(TestApp app) => app.adapter.to(path).where((r) => r.method == 'POST').map((r) => r.data);
  Future<void> ask(WidgetTester t, String question) async {
    await t.ensureVisible(find.byKey(const Key('qa.ask')));
    await t.enterText(find.byKey(const Key('qa.text')), question);
    await t.tap(find.byKey(const Key('qa.ask')));
    await t.pumpAndSettle();
  }

  testWidgets('shows who answered and what still waits; a new question joins the list', (t) async {
    final app = await open(t);
    expect(find.text('Answered by Kinan’s assistant'), findsOneWidget);
    expect(find.text('Waiting for an answer'), findsOneWidget);
    await ask(t, 'What?');
    expect(find.text('Write your question'), findsOneWidget);
    expect(asked(app), isEmpty);
    await ask(t, ' What is it made of? ');
    expect(asked(app), [
      {'question': 'What is it made of?'},
    ]);
    expect(find.text('Linen.'), findsOneWidget);
  });

  testWidgets('a refused question stays in the field with the reason', (t) async {
    await open(t);
    refuse = true;
    await ask(t, 'Buy my watches');
    expect(find.text('Please ask about the product or its delivery'), findsOneWidget);
    expect(find.text('Buy my watches'), findsOneWidget);
  });

  testWidgets('nothing is sent before the customer agrees to AI, or as a guest', (t) async {
    var app = await open(t, aiConsent: false);
    await ask(t, 'What is it made of?');
    await t.tap(find.byKey(const Key('ai.consent.cancel')));
    await t.pumpAndSettle();
    expect(asked(app), isEmpty);
    await t.pumpWidget(const SizedBox());
    app = await open(t, signedIn: false);
    await ask(t, 'What is it made of?');
    expect(asked(app), isEmpty);
    expect(app.container.read(shellTabProvider), ShellTab.account);
  });
}
