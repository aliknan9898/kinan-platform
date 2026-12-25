// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_admin/app.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../support/admin_test_app.dart';
import '../support/backend.dart';
import '../support/fake_http.dart';

const _session = AuthTokens(accessToken: 'tok-1');

Future<void> _tap(WidgetTester tester, Finder f) async {
  await tester.ensureVisible(f);
  await tester.pumpAndSettle();
  await tester.tap(f);
  await tester.pumpAndSettle();
}

/// Batch 2 never calls a route that moves money (the compliance tool checks the code; this checks the traffic).
void _noMoneyCalls(AdminTestApp app) {
  final money = RegExp(r'cancel|refund|procure|pay-|payouts/|wallet/|returns/|rma/');
  expect(app.adapter.calls.where((c) => c.method != 'GET' && money.hasMatch(c.path)), isEmpty);
}

void main() {
  testWidgets('D3 orders: filter, open an order, money actions point to the website', (tester) async {
    final app = AdminTestApp(backend(), session: _session);
    addTearDown(app.dispose);
    await app.pump(tester);

    await _tap(tester, find.byKey(const Key('tab.orders')));
    expect(find.byKey(const Key('order.ord-abc12345')), findsOneWidget);
    expect(find.text('#ORD-ABC1'), findsOneWidget);
    expect(find.textContaining('49.90'), findsNWidgets(2));

    await _tap(tester, find.byKey(const Key('orders.filter.attention')));
    expect(app.adapter.to('/api/admin/orders').last.query, {'status': 'attention'});

    await _tap(tester, find.byKey(const Key('orders.filter.all')));
    await _tap(tester, find.byKey(const Key('order.ord-abc12345')));
    expect(find.byKey(const Key('order.detail')), findsOneWidget);
    expect(tester.widget<Text>(find.byKey(const Key('order.total'))).data, contains('49.90'));
    expect(find.text('Lamp'), findsOneWidget);
    await tester.scrollUntilVisible(find.byKey(const Key('website.open')), 300, scrollable: find.byType(Scrollable).last);
    await _tap(tester, find.byKey(const Key('website.open')));
    expect(app.opened, ['/admin#orders']);
    _noMoneyCalls(app);
  });

  testWidgets('D6 notifications: tap marks one read, then mark all read', (tester) async {
    final app = AdminTestApp(backend(), session: _session);
    addTearDown(app.dispose);
    await app.pump(tester);

    await _tap(tester, find.byKey(const Key('tab.inbox')));
    expect(find.byKey(const Key('notification.n1.unread')), findsOneWidget);
    expect(find.text('Critical'), findsOneWidget);
    await _tap(tester, find.byKey(const Key('notification.n1')));
    expect(app.adapter.to('/api/admin/notifications/n1/read'), hasLength(1));
    await _tap(tester, find.byKey(const Key('notifications.readAll')));
    expect(app.adapter.to('/api/admin/notifications/read-all').single.data, {'tab': 'all'});

    await _tap(tester, find.text('Exceptions'));
    expect(find.byKey(const Key('exception.order:o9')), findsOneWidget);
    expect(find.text('Urgent'), findsOneWidget);
  });

  testWidgets('D5 tasks: create one and mark one done', (tester) async {
    final app = AdminTestApp(backend(), session: _session);
    addTearDown(app.dispose);
    await app.pump(tester);

    await _tap(tester, find.byKey(const Key('tab.inbox')));
    await _tap(tester, find.text('Tasks'));
    expect(app.adapter.to('/api/admin/tasks').first.query, {'status': 'open'});
    expect(find.text('Overdue'), findsOneWidget);

    await _tap(tester, find.byKey(const Key('tasks.add')));
    expect(tester.widget<FilledButton>(find.byKey(const Key('task.create'))).onPressed, isNull, reason: 'a title is required');
    await tester.enterText(find.byKey(const Key('task.title')), 'Check the warehouse');
    await tester.pump();
    await _tap(tester, find.text('High').last);
    await _tap(tester, find.byKey(const Key('task.create')));
    expect(app.adapter.calls.where((c) => c.method == 'POST' && c.path == '/api/admin/tasks').single.data, {
      'title': 'Check the warehouse',
      'priority': 'high',
      'notes': '',
    });

    await _tap(tester, find.byKey(const Key('task.t1.done')));
    expect(app.adapter.calls.where((c) => c.method == 'PATCH').single.data, {'status': 'completed'});
  });

  testWidgets('D4 approvals: approve asks first; reject needs a reason; unsafe images are not loaded', (tester) async {
    final app = AdminTestApp(backend(), session: _session);
    addTearDown(app.dispose);
    await app.pump(tester);

    await _tap(tester, find.byKey(const Key('tab.more')));
    await _tap(tester, find.byKey(const Key('more.approvals')));
    expect(app.adapter.to('/api/admin/listings').single.query, {'status': 'pending_review', 'page': '1'});
    expect(find.byKey(const Key('listing.l1')), findsOneWidget);
    expect(find.textContaining('8%'), findsOneWidget, reason: 'the thinnest margin is shown');
    expect(find.byType(Image), findsNothing, reason: 'http:// images are never loaded');

    await _tap(tester, find.byKey(const Key('listing.l1.approve')));
    await _tap(tester, find.byKey(const Key('approve.cancel')));
    expect(app.adapter.to('/api/admin/listings/l1/approve'), isEmpty);
    await _tap(tester, find.byKey(const Key('listing.l1.approve')));
    await _tap(tester, find.byKey(const Key('approve.confirm')));
    expect(app.adapter.to('/api/admin/listings/l1/approve'), hasLength(1));

    await _tap(tester, find.byKey(const Key('listing.l1.reject')));
    expect(tester.widget<FilledButton>(find.byKey(const Key('reject.confirm'))).onPressed, isNull);
    await tester.enterText(find.byKey(const Key('reject.reason')), 'Photos are blurry');
    await tester.pump();
    await _tap(tester, find.byKey(const Key('reject.confirm')));
    expect(app.adapter.to('/api/admin/listings/l1/reject').single.data, {'reason': 'Photos are blurry'});
  });

  testWidgets('D7 returns are read-only; item requests are answered in words', (tester) async {
    final app = AdminTestApp(backend(), session: _session);
    addTearDown(app.dispose);
    await app.pump(tester);

    await _tap(tester, find.byKey(const Key('tab.more')));
    await _tap(tester, find.byKey(const Key('more.returns')));
    expect(find.byKey(const Key('return.r1')), findsOneWidget);
    expect(find.text('Waiting for a decision'), findsOneWidget);
    expect(find.byKey(const Key('website.returns')), findsOneWidget);
    await tester.pageBack();
    await tester.pumpAndSettle();

    await _tap(tester, find.byKey(const Key('more.requests')));
    expect(find.text('https://item.example/123'), findsOneWidget);
    await _tap(tester, find.byKey(const Key('request.q1.answer')));
    await tester.enterText(find.byKey(const Key('answer.reply')), 'Not available');
    await tester.pump();
    await _tap(tester, find.byKey(const Key('answer.decline')));
    await _tap(tester, find.byKey(const Key('answer.send')));
    expect(app.adapter.calls.where((c) => c.method == 'PATCH').single.data, {'reply': 'Not available', 'status': 'declined'});
    expect(app.external, isEmpty, reason: "the customer's link is never opened");
    _noMoneyCalls(app);
  });

  testWidgets('D8 money: ledger and withdrawals, read-only', (tester) async {
    final app = AdminTestApp(backend(), session: _session);
    addTearDown(app.dispose);
    await app.pump(tester);

    await _tap(tester, find.byKey(const Key('tab.more')));
    await _tap(tester, find.byKey(const Key('more.money')));
    expect(find.text('Balanced'), findsOneWidget);
    expect(find.textContaining('1,200.50'), findsNWidgets(2));
    expect(find.byKey(const Key('money.ledger.approvals')), findsOneWidget);
    await tester.scrollUntilVisible(find.byKey(const Key('payout.p2')), 300, scrollable: find.byType(Scrollable).last);
    expect(tester.widget<Text>(find.byKey(const Key('money.payouts.summary'))).data, contains('100.00'));
    expect(find.textContaining('98.50'), findsOneWidget);
    expect(app.adapter.calls.where((c) => c.method != 'GET'), isEmpty);
  });

  testWidgets('an employee sees only granted panes and cannot act on view-only ones', (tester) async {
    final app = AdminTestApp(
      backend(me: employee(access: const {'notifications': 'view', 'listings': 'view'})),
      session: _session,
    );
    addTearDown(app.dispose);
    await app.pump(tester);

    expect(find.byKey(const Key('tab.orders')), findsNothing);
    await _tap(tester, find.byKey(const Key('tab.inbox')));
    expect(find.byKey(const Key('inbox.panes')), findsNothing, reason: 'one pane only');
    expect(find.byKey(const Key('notifications.readAll')), findsNothing);
    await _tap(tester, find.byKey(const Key('notification.n1')));
    expect(app.adapter.to('/api/admin/notifications/n1/read'), isEmpty);

    await _tap(tester, find.byKey(const Key('tab.more')));
    expect(find.byKey(const Key('more.returns')), findsNothing);
    await _tap(tester, find.byKey(const Key('more.approvals')));
    expect(find.byKey(const Key('listing.l1.approve')), findsNothing);
  });

  testWidgets('a 403 on a section shows No access', (tester) async {
    final app = AdminTestApp(
      backend(extra: (o) => o.uri.path == '/api/admin/returns' ? json(403, {'error': 'No access to this section'}) : null),
      session: _session,
    );
    addTearDown(app.dispose);
    await app.pump(tester);

    await _tap(tester, find.byKey(const Key('tab.more')));
    await _tap(tester, find.byKey(const Key('more.returns')));
    expect(find.byType(NoAccessView), findsOneWidget);
  });

  testWidgets('Arabic: the inbox reads right to left with Arabic plurals', (tester) async {
    final app = AdminTestApp(backend(), session: _session, language: 'ar');
    addTearDown(app.dispose);
    await app.pump(tester);

    await _tap(tester, find.byKey(const Key('tab.inbox')));
    expect(find.text('إشعار غير مقروء'), findsOneWidget);
    expect(Directionality.of(tester.element(find.byKey(const Key('notifications.list')))), TextDirection.rtl);
  });

  testWidgets('a 320px phone at 2x text: tabs and lists fit', (tester) async {
    final app = AdminTestApp(backend(), session: _session);
    addTearDown(app.dispose);
    await tester.binding.setSurfaceSize(const Size(320, 640));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const AdminApp()));
    await tester.pumpAndSettle();
    for (final tab in ['orders', 'inbox', 'more']) {
      await _tap(tester, find.byKey(Key('tab.$tab')));
    }
    await tester.scrollUntilVisible(find.byKey(const Key('more.money')), 200, scrollable: find.byType(Scrollable).last);
    await _tap(tester, find.byKey(const Key('more.money')));
    expect(tester.takeException(), isNull);
  });

  // The 3D design on every main screen: at most one object at a time, nothing cut off.
  for (final (dark, language, size, text) in const [
    (false, 'en', Size(400, 900), 1.0),
    (true, 'ar', Size(400, 900), 1.0),
    (true, 'en', Size(320, 640), 2.0),
    (false, 'ar', Size(320, 640), 2.0),
  ]) {
    testWidgets('3D screens $language ${dark ? 'dark' : 'light'} ${size.width.toInt()} text $text', (tester) async {
      tester.platformDispatcher.textScaleFactorTestValue = text;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      final app = AdminTestApp(backend(), session: _session, language: language);
      addTearDown(app.dispose);
      if (dark) app.container.read(themeModeProvider.notifier).set(ThemeMode.dark);
      await app.pump(tester);
      await tester.binding.setSurfaceSize(size);
      await tester.pumpAndSettle();
      expect(find.byType(KBand), findsOneWidget);
      expect(find.byType(KObject), text > 1.5 ? findsNothing : findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
