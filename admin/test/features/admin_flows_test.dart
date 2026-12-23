// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_core/core/ui/widgets.dart';

import '../support/admin_test_app.dart';
import '../support/backend.dart';
import '../support/fake_http.dart';

const _session = AuthTokens(accessToken: 'tok-1');

Future<void> _tapClear(WidgetTester tester, Finder f) async {
  await tester.ensureVisible(f);
  await tester.pumpAndSettle();
  await tester.tap(f);
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('employee signs in with email and password and lands on the limited home', (tester) async {
    final app = AdminTestApp(backend(me: employee()));
    addTearDown(app.dispose);
    await app.pump(tester);

    expect(find.byKey(const Key('signin.google')), findsOneWidget);
    await tester.enterText(find.byKey(const Key('signin.email')), 'emp@example.test');
    await tester.enterText(find.byKey(const Key('signin.password')), 'pw-test');
    await _tapClear(tester, find.byKey(const Key('signin.submit')));

    expect(find.byKey(const Key('admin.shell')), findsOneWidget);
    expect(app.adapter.to('/api/auth/login').single.data, containsPair('app', 'admin'));
    // An employee without Overview sees only their own sections, and no Staff tab.
    expect(find.byKey(const Key('home.limited')), findsOneWidget);
    expect(find.byKey(const Key('home.section.orders')), findsOneWidget);
    expect(find.byKey(const Key('home.section.payouts')), findsNothing);
    // Tabs follow the grants: Orders (view on orders), no Inbox, and no Staff in More.
    expect(find.byKey(const Key('tab.orders')), findsOneWidget);
    expect(find.byKey(const Key('tab.inbox')), findsNothing);
    await _tapClear(tester, find.byKey(const Key('tab.more')));
    expect(find.byKey(const Key('more.staff')), findsNothing);
    expect(find.byKey(const Key('more.money')), findsNothing);
    expect(find.byKey(const Key('more.settings')), findsOneWidget);
    expect(find.text('Limited access'), findsOneWidget);
    expect(app.adapter.to('/api/admin/overview'), isEmpty);
    expect(app.adapter.to('/api/admin/team/presence'), isNotEmpty);
  }, variant: const TargetPlatformVariant({TargetPlatform.android, TargetPlatform.iOS}));

  testWidgets('a customer account is refused and signed out', (tester) async {
    final app = AdminTestApp(backend(me: customer()));
    addTearDown(app.dispose);
    await app.pump(tester);

    await tester.enterText(find.byKey(const Key('signin.email')), 'buyer@example.test');
    await tester.enterText(find.byKey(const Key('signin.password')), 'pw-test');
    await _tapClear(tester, find.byKey(const Key('signin.submit')));

    expect(find.byKey(const Key('admin.shell')), findsNothing);
    expect(find.byKey(const Key('signin.error')), findsOneWidget);
    expect(find.textContaining('no access to KINAN Admin'), findsOneWidget);
    expect(await app.tokens.read(), isNull);
  });

  testWidgets('owner sees the overview with the 30-day change and every tab', (tester) async {
    final app = AdminTestApp(backend(), session: _session);
    addTearDown(app.dispose);
    await app.pump(tester);

    for (final tab in ['home', 'orders', 'inbox', 'more']) {
      expect(find.byKey(Key('tab.$tab')), findsOneWidget);
    }
    expect(find.text('Owner'), findsOneWidget);
    expect(find.byKey(const Key('overview.revenue')), findsOneWidget);
    expect(find.textContaining('12,400.50'), findsOneWidget);
    // (12400.5 - 11034) / 11034 = +12.4%
    expect(find.descendant(of: find.byKey(const Key('overview.change')), matching: find.textContaining('+12.4%')), findsOneWidget);
    expect(find.descendant(of: find.byKey(const Key('overview.active')), matching: find.text('7')), findsOneWidget);
    expect(find.byKey(const Key('overview.chart')), findsOneWidget);
    expect(find.text('Product waiting for review'), findsOneWidget);
    expect(app.adapter.to('/api/admin/team/presence'), isEmpty, reason: 'the owner is never listed as present staff');
  });

  testWidgets('a 403 on the overview shows No access, not an error', (tester) async {
    final app = AdminTestApp(
      backend(
        me: employee(access: const {'overview': 'view'}),
        extra: (o) => o.uri.path == '/api/admin/overview' ? json(403, {'error': 'No access to this section'}) : null,
      ),
      session: _session,
    );
    addTearDown(app.dispose);
    await app.pump(tester);

    expect(find.byType(NoAccessView), findsOneWidget);
  });

  testWidgets('owner grants a Money section only after confirming, then saves the exact access', (tester) async {
    final app = AdminTestApp(
      backend(
        extra: (o) => o.method == 'PATCH' && o.uri.path == '/api/admin/team/e1'
            ? json(200, employee(access: {'orders': 'view', 'payouts': 'view'}))
            : null,
      ),
      session: _session,
    );
    addTearDown(app.dispose);
    await app.pump(tester);

    await _tapClear(tester, find.byKey(const Key('tab.more')));
    await _tapClear(tester, find.byKey(const Key('more.staff')));
    expect(find.byKey(const Key('staff.e1')), findsOneWidget);
    expect(find.byKey(const Key('staff.e1.state')), findsOneWidget);
    await _tapClear(tester, find.byKey(const Key('staff.e1')));

    // The activity log shows what was done, never the IP address.
    await tester.scrollUntilVisible(find.byKey(const Key('activity.list')), 300, scrollable: find.byType(Scrollable).last);
    expect(find.textContaining('/api/admin/orders/o1'), findsOneWidget);
    expect(find.textContaining('10.0.0.1'), findsNothing);

    await tester.scrollUntilVisible(find.byKey(const Key('access.payouts')), -300, scrollable: find.byType(Scrollable).last);
    final payoutsView = find.descendant(of: find.byKey(const Key('access.payouts')), matching: find.byKey(const Key('level.view')));
    await _tapClear(tester, payoutsView);
    expect(find.byKey(const Key('money.confirm')), findsOneWidget);
    await _tapClear(tester, find.byKey(const Key('money.cancel')));
    await _tapClear(tester, payoutsView);
    await _tapClear(tester, find.byKey(const Key('money.confirm')));

    await _tapClear(tester, find.byKey(const Key('employee.save')));
    final patch = app.adapter.calls.where((c) => c.method == 'PATCH').single;
    expect(patch.data, {
      'status': 'active',
      'access': {'orders': 'view', 'payouts': 'view'},
    });
    expect(find.text('Saved'), findsOneWidget);
  });

  testWidgets('settings signs out and returns to sign-in', (tester) async {
    final app = AdminTestApp(backend(), session: _session);
    addTearDown(app.dispose);
    await app.pump(tester);

    await _tapClear(tester, find.byKey(const Key('tab.more')));
    await _tapClear(tester, find.byKey(const Key('more.settings')));
    expect(find.byKey(const Key('settings.avatar')), findsOneWidget);
    await _tapClear(tester, find.byKey(const Key('settings.signout')));
    expect(find.byKey(const Key('settings')), findsNothing, reason: 'screens opened over the shell close on sign-out');
    expect(find.byKey(const Key('signin.submit')), findsOneWidget);
    expect(await app.tokens.read(), isNull);
  });

  testWidgets('Arabic layout is right-to-left with western digits', (tester) async {
    final app = AdminTestApp(backend(), session: _session, language: 'ar');
    addTearDown(app.dispose);
    await app.pump(tester);

    expect(Directionality.of(tester.element(find.byKey(const Key('admin.shell')))), TextDirection.rtl);
    expect(find.text('المالك'), findsOneWidget);
    expect(find.textContaining('12,400.50'), findsOneWidget);
  });
}
