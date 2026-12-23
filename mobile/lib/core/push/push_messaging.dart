// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

import 'push_config.dart';

/// A received notification: its data (deep-link keys) and, for foreground display, its text.
class PushMessage {
  const PushMessage({required this.data, this.title, this.body});
  final Map<String, dynamic> data;
  final String? title;
  final String? body;
}

/// The device side of push. One implementation over Firebase Messaging; tests use a fake.
abstract interface class PushMessaging {
  /// Asks the customer (iOS alert, Android 13+ POST_NOTIFICATIONS). True when notifications may be shown.
  Future<bool> requestPermission();

  /// iOS: waits (a few seconds at most) for the APNs token, without which [getToken] throws. Other platforms: true at once.
  Future<bool> waitUntilReady();
  Future<String?> getToken();
  Stream<String> get onTokenRefresh;
  Future<void> deleteToken();

  /// Tap that opened the app from a terminated state.
  Future<PushMessage?> initialMessage();

  /// Taps while the app was in the background.
  Stream<PushMessage> get onOpened;

  /// Messages received while the app is open.
  Stream<PushMessage> get onForeground;
}

/// Polls [read] until iOS has handed over the APNs token (it arrives a moment after the permission on a first launch).
/// Returns false when it is still missing after [attempts] tries.
Future<bool> waitForApnsToken(
  Future<String?> Function() read, {
  int attempts = 20,
  Duration interval = const Duration(milliseconds: 500),
}) async {
  for (var i = 0; i < attempts; i++) {
    if (i > 0) await Future<void>.delayed(interval);
    if ((await read() ?? '').isNotEmpty) return true;
  }
  return false;
}

class FirebasePushMessaging implements PushMessaging {
  FirebasePushMessaging._(this._m, {required this._ios});

  /// Initialises Firebase from [config]; null when push is not configured for [platform].
  static Future<FirebasePushMessaging?> initialize(PushConfig config, {required String platform}) async {
    final appId = config.appIdFor(platform);
    if (appId == null) return null;
    await Firebase.initializeApp(
      options: FirebaseOptions(
        apiKey: config.apiKey,
        appId: appId,
        messagingSenderId: config.messagingSenderId,
        projectId: config.projectId,
      ),
    );
    final m = FirebaseMessaging.instance;
    // iOS: show the banner even while the app is open (the tap then arrives through onOpened).
    await m.setForegroundNotificationPresentationOptions(alert: true, badge: true, sound: true);
    await m.setAutoInitEnabled(true);
    return FirebasePushMessaging._(m, ios: platform == 'ios');
  }

  final FirebaseMessaging _m;
  final bool _ios;

  static PushMessage _wrap(RemoteMessage r) => PushMessage(data: r.data, title: r.notification?.title, body: r.notification?.body);

  @override
  Future<bool> requestPermission() async {
    final s = await _m.requestPermission();
    return s.authorizationStatus == AuthorizationStatus.authorized || s.authorizationStatus == AuthorizationStatus.provisional;
  }

  // firebase_messaging 17 deprecates the FCM registration-token API in favour of Firebase Installation ID (FID)
  // registration. The backend sends with FCM HTTP v1 `message.token`, which takes registration tokens: keep this API
  // until the backend's send path is moved to FIDs (docs/NATIVE_SETUP.md, "Push: FID migration").
  @override
  // ignore: deprecated_member_use
  Future<String?> getToken() => _m.getToken();
  @override
  // ignore: deprecated_member_use
  Stream<String> get onTokenRefresh => _m.onTokenRefresh;
  @override
  Future<void> deleteToken() async {
    try {
      // ignore: deprecated_member_use
      await _m.deleteToken();
    } on FirebaseException catch (e) {
      if (e.code != 'apns-token-not-set') rethrow; // iOS without an APNs token: there is no FCM token to delete
    }
  }

  @override
  Future<bool> waitUntilReady() async => !_ios || await waitForApnsToken(_m.getAPNSToken);

  @override
  Future<PushMessage?> initialMessage() async {
    final r = await _m.getInitialMessage();
    return r == null ? null : _wrap(r);
  }

  @override
  Stream<PushMessage> get onOpened => FirebaseMessaging.onMessageOpenedApp.map(_wrap);
  @override
  Stream<PushMessage> get onForeground => FirebaseMessaging.onMessage.map(_wrap);
}
