// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/warehouse_test_app.dart';

void main() {
  // A focused scan field blinks its cursor forever; keep it still so pumpAndSettle can settle.
  setUp(() => EditableText.debugDeterministicCursor = true);
  tearDown(() => EditableText.debugDeterministicCursor = false);

  testWidgets('signs in with app: warehouse and opens the dashboard', (tester) async {
    final app = WarehouseTestApp(backend());
    await app.pump(tester);
    await tester.enterText(find.byKey(const Key('signin.email')), 'wh@kinan.test');
    await tester.enterText(find.byKey(const Key('signin.password')), 'secret-pass');
    await tester.tap(find.byKey(const Key('signin.submit')));
    await tester.pumpAndSettle();
    final login = app.adapter.to('/api/auth/login').single;
    expect((login.data as Map)['app'], 'warehouse');
    expect(find.byKey(const Key('dashboard')), findsOneWidget);
    expect(find.text('Parcels on the way'), findsOneWidget);
    app.dispose();
  });

  testWidgets('a customer account is signed out again and told why', (tester) async {
    final app = WarehouseTestApp(backend(me: staff(role: 'buyer')));
    await app.pump(tester);
    await tester.enterText(find.byKey(const Key('signin.email')), 'buyer@kinan.test');
    await tester.enterText(find.byKey(const Key('signin.password')), 'secret-pass');
    await tester.tap(find.byKey(const Key('signin.submit')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('signin.error')), findsOneWidget);
    expect(app.adapter.to('/api/auth/logout'), isNotEmpty);
    expect(find.byKey(const Key('dashboard')), findsNothing);
    app.dispose();
  });

  testWidgets('scan receives a parcel once and shows the next step', (tester) async {
    final app = WarehouseTestApp(backend(), session: const AuthTokens(accessToken: 'tok-1'));
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.scan')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('scan.field')), 'SF100');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    final calls = app.adapter.to('/api/warehouse/receive').toList();
    expect(calls, hasLength(1));
    expect((calls.single.data as Map)['tracking'], 'SF100');
    expect((calls.single.data as Map)['qc'], 'pass');
    expect(find.text('All parcels are here: pack and ship the order'), findsOneWidget);
    expect(find.byKey(const Key('scan.count')), findsOneWidget);
    app.dispose();
  });

  testWidgets('a repeat scan says already received and changes nothing', (tester) async {
    final app = WarehouseTestApp(
      backend(
        extra: (o) => o.uri.path == '/api/warehouse/receive'
            ? json(200, {
                'parcel': parcel(status: 'received'),
                'matched': true,
                'duplicate': true,
                'readback': {'next': 'All parcels are here: pack and ship the order'},
              })
            : null,
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.scan')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('scan.field')), 'SF100');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(find.text('Already received'), findsOneWidget);
    expect(find.byKey(const Key('scan.count')), findsNothing);
    app.dispose();
  });

  testWidgets('receive form refuses a failed check without a note', (tester) async {
    final app = WarehouseTestApp(backend(), session: const AuthTokens(accessToken: 'tok-1'));
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.receive')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('scan.field')), 'SF100');
    await tester.tap(find.text('Failed'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byKey(const Key('receive.submit')));
    await tester.tap(find.byKey(const Key('receive.submit')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/warehouse/receive'), isEmpty);
    expect(find.text('Describe the problem before receiving a failed parcel'), findsOneWidget);
    app.dispose();
  });

  testWidgets('an unmatched parcel is linked to an order from Inventory', (tester) async {
    final app = WarehouseTestApp(backend(), session: const AuthTokens(accessToken: 'tok-1'));
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.inventory')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('parcel.p3.assign')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('assign.ord_aaaa1111bbbb2222')));
    await tester.pumpAndSettle();
    expect((app.adapter.to('/api/warehouse/parcels/p3/assign').single.data as Map)['order_id'], 'ord_aaaa1111bbbb2222');
    app.dispose();
  });

  testWidgets('dispatch records a shipment with carrier and tracking', (tester) async {
    final app = WarehouseTestApp(backend(), session: const AuthTokens(accessToken: 'tok-1'));
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.dispatch')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('order.ord_aaaa1111bbbb2222.ship')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('ship.submit')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/warehouse/orders/ord_aaaa1111bbbb2222/ship'), isEmpty, reason: 'carrier and tracking are required');
    await tester.enterText(find.byKey(const Key('ship.carrier')), 'DHL');
    await tester.enterText(find.byKey(const Key('scan.field')), 'JD123');
    await tester.tap(find.byKey(const Key('ship.submit')));
    await tester.pumpAndSettle();
    final data = app.adapter.to('/api/warehouse/orders/ord_aaaa1111bbbb2222/ship').single.data as Map;
    expect(data['carrier'], 'DHL');
    expect(data['tracking'], 'JD123');
    app.dispose();
  });

  testWidgets('mark delivered asks first', (tester) async {
    final app = WarehouseTestApp(backend(), session: const AuthTokens(accessToken: 'tok-1'));
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.dispatch')));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.byKey(const Key('shipment.s1.delivered')), 200);
    await tester.tap(find.byKey(const Key('shipment.s1.delivered')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/warehouse/orders/ord_eeee5555ffff6666/delivered'), isEmpty);
    await tester.tap(find.byKey(const Key('confirm.ok')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/warehouse/orders/ord_eeee5555ffff6666/delivered'), hasLength(1));
    app.dispose();
  });

  testWidgets('Arabic: right to left, Arabic tabs', (tester) async {
    final app = WarehouseTestApp(
      backend(),
      session: const AuthTokens(accessToken: 'tok-1'),
      language: 'ar',
    );
    await app.pump(tester);
    expect(find.text('المسح'), findsOneWidget);
    expect(Directionality.of(tester.element(find.byKey(const Key('dashboard')))), TextDirection.rtl);
    app.dispose();
  });

  testWidgets('offline: the dashboard shows a retry, not a crash', (tester) async {
    final app = WarehouseTestApp(
      (o, n) => o.uri.path == '/api/me' ? json(200, {'user': staff()}) : offline(o),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    await app.pump(tester);
    expect(find.byKey(const Key('dashboard')), findsNothing);
    expect(find.byType(FilledButton).evaluate().isNotEmpty || find.textContaining('again').evaluate().isNotEmpty, isTrue);
    app.dispose();
  });
}
