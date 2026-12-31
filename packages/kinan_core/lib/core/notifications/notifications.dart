// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../di/providers.dart';
import '../error/api_exception.dart';
import '../network/kinan_api_client.dart';
import '../session/session_controller.dart';

/// One line of the bell: something that happened to this person, or an [announcement] from Kinan.
class KNotification {
  const KNotification({
    required this.id,
    required this.title,
    this.body = '',
    this.titleAr,
    this.bodyAr,
    this.url,
    this.announcement = false,
    this.isRead = false,
    this.at,
  });
  final String id, title, body;
  final String? titleAr, bodyAr;

  /// A page inside Kinan (`/#/orders/…`), or null. Never another site.
  final String? url;
  final bool announcement, isRead;
  final DateTime? at;

  static final _inside = RegExp(r'^/(?![/\\])');

  static KNotification decode(JsonReader r) {
    final url = r.strOrNull('url');
    return KNotification(
      id: r.str('id'),
      title: r.strOrNull('title') ?? '',
      body: r.strOrNull('body') ?? '',
      titleAr: r.strOrNull('title_ar'),
      bodyAr: r.strOrNull('body_ar'),
      url: url != null && _inside.hasMatch(url) ? url : null,
      announcement: r.flag('announcement'),
      isRead: r.flag('is_read'),
      at: r.timeOrNull('created_at'),
    );
  }
}

class NotificationInbox {
  const NotificationInbox({required this.unread, required this.items});
  final int unread;
  final List<KNotification> items;

  static NotificationInbox decode(JsonReader r) =>
      NotificationInbox(unread: r.intOrNull('unread') ?? 0, items: r.objects('items').map(KNotification.decode).toList());
}

/// The bell of one app (`shop`, `seller`, `ship`, `reels` or `warehouse`): src/services/notificationCenter.js.
/// Null while nobody is signed in, or when this account has no bell in this app. Nothing is kept on the phone.
final notificationsProvider = NotifierProvider.family<NotificationsController, NotificationInbox?, String>(NotificationsController.new);

class NotificationsController extends Notifier<NotificationInbox?> {
  NotificationsController(this.app);
  final String app;

  /// How long an answer is fresh enough for another screen's bell.
  static const fresh = Duration(seconds: 30);
  final _age = Stopwatch();
  Future<void>? _loading;

  /// Goes up with every account and every answer, so a late answer never replaces a newer one or another account's.
  int _turn = 0;

  @override
  NotificationInbox? build() {
    final user = ref.watch(sessionProvider.select((s) => s.user?.id));
    _turn++;
    _loading = null;
    _age
      ..stop()
      ..reset();
    if (user != null) Future.microtask(refresh);
    return null;
  }

  /// Asks the server, unless an answer is still [fresh] and [force] is false. A failure keeps what is on screen.
  Future<void> refresh({bool force = false}) {
    if (!ref.mounted || !ref.read(sessionProvider).isSignedIn) return Future.value();
    if (!force && _age.isRunning && _age.elapsed < fresh) return Future.value();
    return _loading ??= _load().whenComplete(() => _loading = null);
  }

  Future<void> _load() async {
    final turn = _turn;
    try {
      final inbox = await ref
          .read(kinanApiClientProvider)
          .getObject(KinanPaths.notifications, NotificationInbox.decode, query: {'app': app});
      if (ref.mounted && turn == _turn) _set(inbox);
    } on ApiException catch (e) {
      if (ref.mounted && turn == _turn && (e.statusCode == 401 || e.statusCode == 403)) state = null;
    }
  }

  void _set(NotificationInbox inbox) {
    _turn++;
    _age
      ..reset()
      ..start();
    state = inbox;
  }

  /// Marks one as read, or all of them. Throws when the server did not take it.
  Future<void> markRead([String? id]) async {
    final user = ref.read(sessionProvider).user?.id;
    final inbox = await ref.read(kinanApiClientProvider).postObject(KinanPaths.notificationsRead, {
      'app': app,
      'id': ?id,
    }, NotificationInbox.decode);
    if (ref.mounted && user == ref.read(sessionProvider).user?.id) _set(inbox);
  }
}
