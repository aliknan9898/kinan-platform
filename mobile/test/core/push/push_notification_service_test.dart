// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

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
