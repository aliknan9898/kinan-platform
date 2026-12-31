// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_seller/routing/seller_tab.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/seller_test_app.dart';

void main() {
  testWidgets('a notification opens its tab, or the website for a page the app does not have', (t) async {
    final app = SellerTestApp(
      backend(
        extra: (o) => o.uri.path.startsWith('/api/notifications')
            ? json(200, {
                'unread': 1,
                'items': [
                  {'id': 'n1', 'title': 'New order', 'url': '/seller#/orders', 'is_read': false},
                  {'id': 'n2', 'title': 'eBay needs you', 'url': '/seller#/ebay', 'is_read': true},
                ],
              })
            : null,
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(t);
    for (final id in ['n1', 'n2']) {
      await t.tap(find.byKey(const Key('notifications.bell')));
      await t.pumpAndSettle();
      await t.tap(find.byKey(Key('notification.$id')));
      await t.pumpAndSettle();
    }
    expect(app.container.read(sellerTabProvider), SellerTab.orders);
    expect(app.opened, ['/seller#/ebay']);
  });
}
