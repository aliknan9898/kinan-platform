// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/reels_test_app.dart';

void main() {
  testWidgets('a notification about an order opens Kinan Shop', (t) async {
    final server = ReelsServer();
    final app = ReelsTestApp(
      (o, n) => o.uri.path.startsWith('/api/notifications')
          ? json(200, {
              'unread': 1,
              'items': [
                {'id': 'n1', 'title': 'Your order is on its way', 'url': '/#/orders/mko_1', 'is_read': false},
              ],
            })
          : server.call(o, n),
    );
    await app.pump(t);
    await t.tap(find.byKey(const Key('notifications.bell')));
    await settle(t);
    await t.tap(find.byKey(const Key('notification.n1')));
    await settle(t);
    expect(app.opened, ['/#/orders/mko_1']);
  });
}
