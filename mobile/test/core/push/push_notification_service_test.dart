// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/deep_link/app_route.dart';
import 'package:kinan_shop/core/di/providers.dart';
import 'package:kinan_shop/core/push/push_messaging.dart';
import 'package:kinan_shop/core/push/push_notification_service.dart';
import 'package:kinan_shop/core/push/push_providers.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

void main() {
  late FakeMessaging messaging;
  late TestApp app;
  late PushNotificationService push;

  setUp(() {
    messaging = FakeMessaging();
    app = TestApp((o, _) => json(200, {'ok': true}), messaging: messaging);
    push = app.container.read(pushNotificationServiceProvider)!;
  });
  tearDown(() => app.dispose());

  test('enable: permission, then the FCM token is registered with the backend (provider fcm)', () async {
    expect(await push.enable(), isTrue);
    final c = app.adapter.to('/api/push/devices').single;
    expect(c.method, 'POST');
    expect(c.data, {'token': 'fcm-token-1', 'provider': 'fcm', 'platform': 'ios', 'app': 'shop'});
    expect(app.container.read(pushTokenRegistryProvider), same(push));

    messaging.refresh.add('fcm-token-2');
    for (var i = 0; i < 200 && push.registeredToken != 'fcm-token-2'; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 10));
    }
    expect(app.adapter.to('/api/push/devices').last.data, containsPair('token', 'fcm-token-2'));
    expect(push.registeredToken, 'fcm-token-2');
  });

  test('iOS: the APNs token is late: nothing fails, and the token is registered when it arrives', () async {
    messaging.ready = () async => false;
    expect(await push.enable(), isFalse);
    expect(app.adapter.calls, isEmpty);
    messaging.refresh.add('fcm-late');
    for (var i = 0; i < 200 && push.registeredToken == null; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 10));
    }
    expect(app.adapter.to('/api/push/devices').single.data, containsPair('token', 'fcm-late'));
  });

  test('iOS: signing out while the APNs token is awaited registers nothing afterwards', () async {
    final apns = Completer<bool>();
    messaging.ready = () => apns.future;
    final enabling = push.enable();
    await Future<void>.delayed(Duration.zero);
    await push.unregister();
    await push.clearLocal();
    apns.complete(true);
    expect(await enabling, isFalse);
    messaging.refresh.add('fcm-next');
    await Future<void>.delayed(const Duration(milliseconds: 50));
    expect(app.adapter.to('/api/push/devices').where((c) => c.method == 'POST'), isEmpty);
  });

  test('the token stream announcing the token being registered does not send it twice', () async {
    final enabling = push.enable();
    await Future<void>.delayed(Duration.zero);
    messaging.refresh.add('fcm-token-1');
    expect(await enabling, isTrue);
    await Future<void>.delayed(const Duration(milliseconds: 50));
    expect(app.adapter.to('/api/push/devices'), hasLength(1));
  });

  test('waitForApnsToken: polls until the token is there, and gives up', () async {
    var n = 0;
    expect(await waitForApnsToken(() async => ++n < 3 ? null : 'apns', interval: Duration.zero), isTrue);
    expect(n, 3);
    expect(await waitForApnsToken(() async => null, attempts: 4, interval: Duration.zero), isFalse);
  });

  test('declined permission: nothing is sent, no error', () async {
    messaging.allow = false;
    expect(await push.enable(), isFalse);
    expect(app.adapter.calls, isEmpty);
  });

  test('backend down: enable reports false (notifications are optional), the app carries on', () async {
    final down = TestApp((o, _) => offline(o), messaging: FakeMessaging());
    addTearDown(down.dispose);
    expect(await down.container.read(pushNotificationServiceProvider)!.enable(), isFalse);
  });

  test('sign-out / deletion: the token is removed on the server, then dropped on the phone', () async {
    await push.enable();
    await push.unregister();
    final del = app.adapter.to('/api/push/devices').last;
    expect(del.method, 'DELETE');
    expect(del.data, {'token': 'fcm-token-1'});
    await push.clearLocal();
    expect(messaging.deletes, 1);
    expect(push.registeredToken, isNull);
  });

  test('foreground message → in-app notice carrying the validated route', () async {
    await push.start();
    final notice = push.foreground.first;
    messaging.foreground.add(
      const PushMessage(title: 'Return approved', body: 'RMA-1A2B3C4D', data: {'kind': 'rma', 'rma_code': 'RMA-1A2B3C4D'}),
    );
    final n = await notice;
    expect(n.title, 'Return approved');
    expect(n.route, const ReturnRoute('RMA-1A2B3C4D'));
  });
}
