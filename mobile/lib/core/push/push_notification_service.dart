// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import '../deep_link/app_route.dart';
import '../deep_link/deep_link_navigator.dart';
import '../deep_link/deep_link_parser.dart';
import '../network/api_client.dart';
import 'push_messaging.dart';
import 'push_token_registry.dart';

/// A notification that arrived while the app was open (Android does not show those itself): the app shows an
/// in-app banner with "View" that opens [route].
class ForegroundNotice {
  const ForegroundNotice({required this.title, required this.body, required this.route});
  final String title;
  final String body;
  final AppRoute? route;
}

/// Push notifications (FCM; iOS via APNs through Firebase) for signed-in customers:
///  * [start]: routes taps — cold start, background and foreground — through the deep-link allowlist to:
///    consolidation group (`GRP-…`), DDP tracking milestone (EUB / SFC / 4PX), return / refund (`RMA-…`), order, product;
///  * [enable]: asks permission and registers this device's token with the backend (`POST push/devices`, provider
///    fcm); token refreshes are re-registered;
///  * [unregister] / [clearLocal] ([PushTokenRegistry]): sign-out and account deletion stop pushes to this phone.
class PushNotificationService implements PushTokenRegistry {
  PushNotificationService({
    required this._messaging,
    required this._api,
    required this._navigator,
    required this.platform,
    this.appVersion = '',
    this._parser = const DeepLinkParser(),
  });

  static const devicesPath = 'push/devices';
  final PushMessaging _messaging;
  final ApiClient _api;
  final DeepLinkNavigator _navigator;
  final DeepLinkParser _parser;
  final String platform;
  final String appVersion;
  final _foreground = StreamController<ForegroundNotice>.broadcast();
  final _subs = <StreamSubscription<Object?>>[];
  String? _registered;
  bool _started = false;

  /// Notifications are wanted for the signed-in customer: set by [enable], cleared at sign-out / opt-out, so a token that
  /// arrives late is never registered for someone who has left.
  bool _wanted = false;
  bool _listensForTokens = false;
  (String, Future<void>)? _sending;

  Stream<ForegroundNotice> get foreground => _foreground.stream;

  /// The token registered with the backend in this run, if any.
  String? get registeredToken => _registered;

  Future<void> start() async {
    if (_started) return;
    _started = true;
    _subs.add(_messaging.onOpened.listen(_openFrom));
    _subs.add(
      _messaging.onForeground.listen(
        (m) => _foreground.add(ForegroundNotice(title: m.title ?? '', body: m.body ?? '', route: _parser.parseNotification(m.data))),
      ),
    );
    final initial = await _messaging.initialMessage();
    if (initial != null) _openFrom(initial);
  }

  void _openFrom(PushMessage m) => _navigator.open(_parser.parseNotification(m.data) ?? const HomeRoute());

  /// After sign-in. Returns false when the customer declined or the token could not be registered (no error shown:
  /// notifications are optional, and the app works without them).
  Future<bool> enable() async {
    try {
      if (!await _messaging.requestPermission()) return false;
      _wanted = true;
      // Before the token is asked for: on iOS it can arrive after the wait below, and is then registered from here.
      if (!_listensForTokens) {
        _listensForTokens = true;
        _subs.add(
          _messaging.onTokenRefresh.listen((t) {
            if (_wanted && t.isNotEmpty && t != _registered) unawaited(_register(t).catchError((Object _) {}));
          }),
        );
      }
      if (!await _messaging.waitUntilReady() || !_wanted) return false;
      final token = await _messaging.getToken();
      if (token == null || token.isEmpty || !_wanted) return false;
      await _register(token);
      return true;
    } catch (_) {
      return false;
    }
  }

  /// One request per token: the token stream may announce the same token [enable] is registering.
  Future<void> _register(String token) {
    final sending = _sending;
    if (sending != null && sending.$1 == token) return sending.$2;
    final request = _send(token).whenComplete(() => _sending = null);
    _sending = (token, request);
    return request;
  }

  Future<void> _send(String token) async {
    await _api.post<dynamic>(
      devicesPath,
      data: {'token': token, 'provider': 'fcm', 'platform': platform, 'app': 'shop', if (appVersion.isNotEmpty) 'app_version': appVersion},
    );
    _registered = token;
  }

  /// Sign-out: tell the backend to stop sending to this phone (before the session ends). Best effort.
  @override
  Future<void> unregister() async {
    _wanted = false;
    final token = _registered ?? await _safeToken();
    if (token == null) return;
    try {
      await _api.delete<dynamic>(devicesPath, data: {'token': token});
    } catch (_) {}
    _registered = null;
  }

  /// Sign-out / deletion: drop the FCM token on the phone so a new one is issued for the next customer.
  @override
  Future<void> clearLocal() async {
    _wanted = false;
    _registered = null;
    await _messaging.deleteToken();
  }

  Future<String?> _safeToken() async {
    try {
      return await _messaging.getToken();
    } catch (_) {
      return null;
    }
  }

  Future<void> dispose() async {
    for (final s in _subs) {
      await s.cancel();
    }
    await _foreground.close();
  }
}
