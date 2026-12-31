// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';
import 'package:kinan_core/core/notifications/notifications.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/warehouse_test_app.dart';

Map<String, Object?> note(String id, {bool read = false, String? url, bool announcement = false}) => {
  'id': id,
  'title': 'Title $id',
  'title_ar': 'عنوان $id',
  'body': 'Body $id',
  'body_ar': null,
  'url': url,
  'announcement': announcement,
  'is_read': read,
  'created_at': DateTime.utc(2026, 12, 20).millisecondsSinceEpoch,
};

/// The bell is the same widget in every app; its rules are tested here, where each app opens a page in its own tests.
void main() {
  late List<Map<String, Object?>> items;
  late int status;
  late WarehouseTestApp app;
  const list = '/api/notifications', read = '/api/notifications/read';

  Map<String, Object?> inbox() => {'unread': items.where((n) => n['is_read'] == false).length, 'items': items};
  WarehouseTestApp create({String language = 'en', bool signedIn = true}) {
    final wh = Warehouse();
    return app = WarehouseTestApp(
      (o, n) {
        if (o.uri.path == list) return status == 200 ? json(200, inbox()) : json(status, {'error': 'Refused'});
        if (o.uri.path == read) {
          if (status != 200) return json(status, {'error': 'Refused'});
          final id = (o.data as Map)['id'];
          for (final x in items) {
            if (id == null || x['id'] == id) x['is_read'] = true;
          }
          return json(200, inbox());
        }
        return wh.call(o, n);
      },
      language: language,
      signedIn: signedIn,
    );
  }

  setUp(() {
    status = 200;
    items = [note('n1', url: '/warehouse'), note('n2', announcement: true), note('n3', read: true)];
  });

  final bell = find.byKey(const Key('notifications.bell'));
  Future<void> tap(WidgetTester t, Finder f) async {
    await t.tap(f);
    await t.pumpAndSettle();
  }

  testWidgets('shows how many are new, and marks them all as read', (t) async {
    await create().pump(t);
    expect(app.adapter.to(list).single.query, {'app': 'warehouse'});
    expect(find.descendant(of: bell, matching: find.text('2')), findsOneWidget);
    await tap(t, bell);
    expect(find.text('Body n1'), findsOneWidget);
    expect(find.text('New · From Kinan · 20 December'), findsOneWidget);
    await tap(t, find.byKey(const Key('notifications.readAll')));
    expect(app.adapter.to(read).single.data, {'app': 'warehouse'});
    expect(find.byKey(const Key('notifications.readAll')), findsNothing);
  });

  testWidgets('one without a page is marked as read in place; one with a page closes the list', (t) async {
    await create().pump(t);
    await tap(t, bell);
    await tap(t, find.byKey(const Key('notification.n2')));
    expect(app.adapter.to(read).single.data, {'app': 'warehouse', 'id': 'n2'});
    expect(find.text('Title n2'), findsOneWidget);
    await tap(t, find.byKey(const Key('notification.n1')));
    expect(find.text('Title n1'), findsNothing);
    expect(app.adapter.to('/api/warehouse/overview'), hasLength(2), reason: 'fresh queues');
    expect(
      find.descendant(of: bell, matching: find.byType(Text)),
      findsNothing,
      reason: 'nothing new is left',
    );
  });

  testWidgets('asks again every minute; a lost connection keeps the number', (t) async {
    await create().pump(t);
    items.add(note('n4'));
    await t.pump(const Duration(minutes: 1));
    await t.pumpAndSettle();
    expect(find.descendant(of: bell, matching: find.text('3')), findsOneWidget);
    status = 500;
    await t.pump(const Duration(minutes: 1));
    await t.pumpAndSettle();
    expect(find.descendant(of: bell, matching: find.text('3')), findsOneWidget);
  });

  testWidgets('a refused “read” is said and changes nothing', (t) async {
    await create().pump(t);
    await tap(t, bell);
    status = 409;
    await tap(t, find.byKey(const Key('notifications.readAll')));
    expect(find.text('Refused'), findsOneWidget);
    expect(find.byKey(const Key('notifications.readAll')), findsOneWidget);
  });

  testWidgets('no bell for an account that has none, and nothing is asked as a guest', (t) async {
    status = 403;
    await create().pump(t);
    expect(bell, findsNothing);
    app = create(signedIn: false);
    await app.pump(t);
    expect(app.adapter.to(list), isEmpty);
  });

  testWidgets('another account never sees the last one’s notifications', (t) async {
    await create().pump(t);
    final c = app.container;
    expect(c.read(notificationsProvider('warehouse'))!.unread, 2);
    c.read(sessionProvider.notifier).becameGuest();
    expect(c.read(notificationsProvider('warehouse')), isNull);
    await t.pumpAndSettle();
  });

  testWidgets('Arabic: its own text, English where there is none', (t) async {
    await create(language: 'ar').pump(t);
    await tap(t, bell);
    expect(find.text('الإشعارات'), findsOneWidget);
    expect(find.text('عنوان n1'), findsOneWidget);
    expect(find.text('Body n1'), findsOneWidget);
  });

  test('a link to another site is dropped', () {
    for (final url in ['https://evil.test', '//evil.test', r'/\evil.test', 'javascript:1']) {
      expect(KNotification.decode(JsonReader(note('x', url: url).cast())).url, isNull, reason: url);
    }
    expect(KNotification.decode(JsonReader(note('x', url: '/#/orders/1').cast())).url, '/#/orders/1');
  });
}
