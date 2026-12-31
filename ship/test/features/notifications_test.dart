// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_ship/features/bookings/presentation/my_bookings_screen.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/ship_test_app.dart';

void main() {
  testWidgets('a notification about a booking opens my bookings', (t) async {
    final app = ShipTestApp(
      (o, n) => backend(
        extra: (o) => o.uri.path.startsWith('/api/notifications')
            ? json(200, {
                'unread': 1,
                'items': [
                  {'id': 'n1', 'title': 'Your parcel is booked', 'url': '/ship#mine', 'is_read': false},
                ],
              })
            : null,
      )(o, n),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(t);
    expect(app.adapter.to('/api/notifications').first.query, {'app': 'ship'});
    await t.tap(find.byKey(const Key('notifications.bell')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const Key('notification.n1')));
    await t.pumpAndSettle();
    expect(find.byType(MyBookingsScreen), findsOneWidget);
  });
}
