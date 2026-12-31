// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/ui/shell_tab.dart';
import 'package:kinan_shop/features/notifications/shop_bell.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

void main() {
  late bool offers;
  late TestApp app;

  Future<void> start(WidgetTester t) async {
    offers = true;
    app = TestApp((o, _) {
      final body = o.data;
      return switch ((o.method, o.uri.path)) {
        ('PUT', '/api/buyer/weekly-offers') => json(200, {'app': offers = (body as Map)['app'] as bool}),
        ('GET', '/api/buyer/weekly-offers') => json(200, {'app': offers}),
        (_, '/api/notifications' || '/api/notifications/read') => json(200, {
          'unread': 1,
          'items': [
            {'id': 'n1', 'title': 'Your order was shipped', 'url': '/#/orders', 'is_read': false},
          ],
        }),
        _ => json(200, {'items': <Object>[], 'reviews': <Object>[], 'count': 0}),
      };
    });
    addTearDown(app.dispose);
    await t.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await t.pump(const Duration(seconds: 1));
  }

  Future<void> signIn(WidgetTester t) async {
    await app.container
        .read(sessionProvider.notifier)
        .signedIn(const SessionUser(id: 'u1', email: 'a@example.test', name: 'A', role: 'buyer'));
    await t.pump(const Duration(seconds: 1));
    await t.pump(const Duration(seconds: 1));
  }

  Future<void> tap(WidgetTester t, String key) async {
    await t.tap(find.byKey(Key(key)));
    await t.pump(const Duration(seconds: 1));
    await t.pump(const Duration(seconds: 1));
  }

  testWidgets('guests have no bell; a customer’s opens the page of a notification', (t) async {
    await start(t);
    expect(find.byKey(const Key('notifications.bell')), findsNothing);
    expect(app.adapter.to('/api/notifications'), isEmpty);
    await signIn(t);
    await tap(t, 'notifications.bell');
    await tap(t, 'notification.n1');
    expect(app.container.read(shellTabProvider), ShellTab.orders);
  });

  testWidgets('the weekly offers message is switched off where it arrives', (t) async {
    await start(t);
    await signIn(t);
    await tap(t, 'notifications.bell');
    await tap(t, 'notifications.weeklyOffers');
    expect(offers, isFalse);
    expect(t.widget<SwitchListTile>(find.byKey(const Key('notifications.weeklyOffers'))).value, isFalse);
  });

  testWidgets('addresses of the site open inside the app; the others in the browser', (t) async {
    await start(t);
    final open = app.container.read(openShopAddressProvider);
    open('/ship#mine');
    open('/christmas');
    expect(app.sitePages, ['/ship#mine', '/christmas']);
    open('/shop#/deals');
    await t.pump(const Duration(seconds: 1));
    expect(app.sitePages, hasLength(2));
    open('/#/cart');
    await t.pump(const Duration(seconds: 1));
    expect(app.container.read(shellTabProvider), ShellTab.cart);
  });
}
