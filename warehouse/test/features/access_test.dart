// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_warehouse/features/access/domain/warehouse_account.dart';
import 'package:kinan_warehouse/features/operations/presentation/operations_screen.dart';
import 'package:kinan_warehouse/features/access/presentation/sign_in_screen.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/warehouse_test_app.dart';

Future<void> signIn(WidgetTester t, String password) async {
  await t.enterText(find.byKey(const Key('signin.email')), ' wei@example.test ');
  await t.enterText(find.byKey(const Key('signin.password')), password);
  await t.tap(find.byKey(const Key('signin.submit')));
  await t.pumpAndSettle();
}

void main() {
  test('the warehouse and admin roles and the owner may enter, nobody else', () {
    bool ok(String role, [bool owner = false]) => WarehouseAccount.allowed(role: role, owner: owner);
    expect([ok('warehouse'), ok('admin'), ok('seller', true)], everyElement(isTrue));
    expect([ok('buyer'), ok('seller'), ok('support'), ok('')], everyElement(isFalse));
  });

  testWidgets('staff sign in with email and password; the token is kept in the secure store', (t) async {
    final app = WarehouseTestApp(Warehouse().call, signedIn: false);
    await app.pump(t);
    expect(find.byType(SignInScreen), findsOneWidget);
    await signIn(t, 'right');
    expect(find.byType(OperationsScreen), findsOneWidget);
    expect((await app.tokens.read())!.accessToken, 'tok');
    expect((app.adapter.to('/api/auth/login').single.data! as Map)['email'], 'wei@example.test');
    expect(app.adapter.to('/api/warehouse/overview').single.headers['Authorization'], 'Bearer tok');
  });

  testWidgets('a wrong password says so, in the app language, and opens nothing', (t) async {
    final app = WarehouseTestApp(Warehouse().call, signedIn: false, language: 'ar');
    await app.pump(t);
    await signIn(t, 'wrong');
    expect(find.text('البريد الإلكتروني أو كلمة المرور غير صحيحة'), findsOneWidget);
    expect(Directionality.of(t.element(find.byType(SignInScreen))), TextDirection.rtl);
    expect(await app.tokens.read(), isNull);
  });

  testWidgets('a customer account is signed out at once, on the server too', (t) async {
    final wh = Warehouse()..user = {...staff, 'role': 'buyer'};
    final app = WarehouseTestApp(wh.call, signedIn: false);
    await app.pump(t);
    await signIn(t, 'right');
    expect(find.text('This account has no warehouse access'), findsOneWidget);
    expect(await app.tokens.read(), isNull);
    expect(app.adapter.to('/api/auth/logout'), hasLength(1));
    expect(app.adapter.to('/api/warehouse/overview'), isEmpty);
  });

  testWidgets('the owner enters whatever their role is', (t) async {
    final wh = Warehouse()..user = {...staff, 'role': 'seller', 'owner': true};
    final app = WarehouseTestApp(wh.call);
    await app.pump(t);
    expect(find.byType(OperationsScreen), findsOneWidget);
  });

  testWidgets('Google: the browser opens with a PKCE challenge and the link back signs in', (t) async {
    final app = WarehouseTestApp(Warehouse().call, signedIn: false);
    await app.pump(t);
    await t.tap(find.byKey(const Key('signin.google')));
    await t.pumpAndSettle();
    final q = app.external.single.queryParameters;
    expect(app.external.single.path, '/auth/google');
    expect(q['app'], 'warehouse_app');
    expect(q['challenge'], matches(RegExp(r'^[A-Za-z0-9_-]{43}$')));
    app.links.add(Uri.parse('kinanwarehouse://signin?code=one-time'));
    await t.pumpAndSettle();
    expect(find.byType(OperationsScreen), findsOneWidget);
    final sent = app.adapter.to('/api/auth/google/handoff').single.data! as Map;
    expect(sent['code'], 'one-time');
    expect(sent['verifier'], matches(RegExp(r'^[A-Za-z0-9._~-]{43,128}$')));
  });

  testWidgets('a link this phone did not ask for is ignored', (t) async {
    final app = WarehouseTestApp(Warehouse().call, signedIn: false);
    await app.pump(t);
    app.links.add(Uri.parse('kinanwarehouse://signin?code=someone-else'));
    await t.pumpAndSettle();
    expect(app.adapter.to('/api/auth/google/handoff'), isEmpty);
    expect(find.byType(SignInScreen), findsOneWidget);
  });

  testWidgets('offline at start keeps the session and offers to try again', (t) async {
    final wh = Warehouse()..down = true;
    final app = WarehouseTestApp(wh.call);
    await app.pump(t);
    expect(find.byType(SignInScreen), findsNothing);
    expect(await app.tokens.read(), isNotNull);
    wh.down = false;
    await t.tap(find.text('Try again'));
    await t.pumpAndSettle();
    expect(find.byType(OperationsScreen), findsOneWidget);
  });

  testWidgets('sign out erases the session and the waiting photo, and returns to sign-in', (t) async {
    final app = WarehouseTestApp(Warehouse().call);
    await app.pump(t);
    await t.tap(find.byKey(const Key('home.account')));
    await t.pumpAndSettle();
    await t.tap(find.text('العربية'));
    await t.pumpAndSettle();
    expect(app.preferences.values['kinan_lang'], 'ar');
    await t.tap(find.byKey(const Key('account.signout')));
    await t.pumpAndSettle();
    expect(find.byType(SignInScreen), findsOneWidget);
    expect(await app.tokens.read(), isNull);
    expect(app.photos.forgotten, isTrue);
    expect(app.preferences.values['kinan_lang'], 'ar', reason: 'display settings stay');
  });

  testWidgets('forgotten password opens the website', (t) async {
    final app = WarehouseTestApp(Warehouse().call, signedIn: false);
    await app.pump(t);
    await t.tap(find.byKey(const Key('signin.forgot')));
    expect(app.opened, ['/reset?app=warehouse']);
  });
}
