// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../l10n/european_text.dart';
import '../di/providers.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import '../ui/kinan_icons.dart';
import '../ui/kinan_ui.dart';
import '../ui/widgets.dart' show localizedError;
import 'notifications.dart';

/// The bell's own words. They are here and not in an ARB file because Kinan Shop does not load the core's ARB texts.
enum _Text {
  title(['Notifications', 'الإشعارات', 'Notifications', 'Benachrichtigungen', 'Notifiche', 'Notificaciones']),
  readAll([
    'Mark all as read',
    'تحديد الكل كمقروء',
    'Tout marquer comme lu',
    'Alle als gelesen markieren',
    'Segna tutto come letto',
    'Marcar todo como leído',
  ]),
  none([
    'No notifications yet',
    'لا توجد إشعارات بعد',
    'Aucune notification pour le moment',
    'Noch keine Benachrichtigungen',
    'Ancora nessuna notifica',
    'Aún no hay notificaciones',
  ]),
  fromKinan(['From Kinan', 'من Kinan', 'De Kinan', 'Von Kinan', 'Da Kinan', 'De Kinan']),
  unread(['New', 'جديد', 'Nouveau', 'Neu', 'Nuovo', 'Nuevo']),
  offline([
    'No connection. Check your internet and try again.',
    'لا يوجد اتصال. تحقق من الإنترنت وحاول مرة أخرى.',
    'Pas de connexion. Vérifiez votre accès à Internet et réessayez.',
    'Keine Verbindung. Prüfen Sie Ihr Internet und versuchen Sie es erneut.',
    'Nessuna connessione. Controlla Internet e riprova.',
    'Sin conexión. Comprueba tu conexión a Internet e inténtalo de nuevo.',
  ]),
  failed([
    'Something went wrong. Please try again.',
    'حدث خطأ ما. حاول مرة أخرى.',
    'Un problème est survenu. Veuillez réessayer.',
    'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.',
    'Qualcosa è andato storto. Riprova.',
    'Algo ha salido mal. Inténtalo de nuevo.',
  ]);

  const _Text(this._in);
  final List<String> _in;
  static const _languages = ['en', 'ar', 'fr', 'de', 'it', 'es'];
  String of(String language) => _in[_languages.indexOf(language).clamp(0, _in.length - 1)];
}

/// What went wrong with the bell, in the customer's language.
String notificationsError(Object error, String language) =>
    localizedError(_Text.offline.of(language), _Text.failed.of(language), error, language: language);

/// The bell in an app's header, with the number of unread notifications. It shows once someone with a bell is signed in,
/// and asks the server again every minute while its page is on screen, as the website does.
class KNotificationsBell extends ConsumerStatefulWidget {
  const KNotificationsBell({super.key, required this.app, required this.onOpen, this.footer, this.color, this.size = 42});

  /// `shop`, `seller`, `ship`, `reels` or `warehouse`.
  final String app;

  /// Opens the page a notification is about. The list is closed first, so [BuildContext] is the bell's.
  final void Function(BuildContext context, String url) onOpen;

  /// Below the list (Kinan Shop: the weekly offers switch).
  final Widget? footer;
  final Color? color;
  final double size;

  @override
  ConsumerState<KNotificationsBell> createState() => _KNotificationsBellState();
}

class _KNotificationsBellState extends ConsumerState<KNotificationsBell> {
  static const _every = Duration(minutes: 1);
  late final Timer _timer;
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(_every, (_) => _refresh(force: true));
    _lifecycle = AppLifecycleListener(onResume: _refresh);
    WidgetsBinding.instance.addPostFrameCallback((_) => _refresh());
  }

  @override
  void dispose() {
    _timer.cancel();
    _lifecycle.dispose();
    super.dispose();
  }

  void _refresh({bool force = false}) {
    if (!mounted || !(ModalRoute.of(context)?.isCurrent ?? true)) return;
    final now = WidgetsBinding.instance.lifecycleState;
    if (now != null && now != AppLifecycleState.resumed) return;
    unawaited(ref.read(notificationsProvider(widget.app).notifier).refresh(force: force));
  }

  Future<void> _open() async {
    final url = await Navigator.of(context).push(
      MaterialPageRoute<String>(
        builder: (_) => NotificationsScreen(app: widget.app, footer: widget.footer),
      ),
    );
    if (url != null && mounted) widget.onOpen(context, url);
  }

  @override
  Widget build(BuildContext context) {
    final inbox = ref.watch(notificationsProvider(widget.app));
    if (inbox == null) return const SizedBox.shrink();
    return KIconButton(
      key: const Key('notifications.bell'),
      icon: KinanIcon.bell,
      size: widget.size,
      color: widget.color,
      badge: inbox.unread,
      tooltip: _Text.title.of(ref.watch(appLanguageProvider)),
      onPressed: _open,
    );
  }
}

/// The list behind the bell. Closes with the page to open when a notification that has one is tapped.
class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key, required this.app, this.footer});
  final String app;
  final Widget? footer;

  @override
  ConsumerState<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  NotificationsController get _bell => ref.read(notificationsProvider(widget.app).notifier);

  @override
  void initState() {
    super.initState();
    Future.microtask(() => _bell.refresh(force: true));
  }

  Future<void> _read([String? id]) async {
    try {
      await _bell.markRead(id);
    } catch (e) {
      if (mounted) showKToast(context, notificationsError(e, ref.read(appLanguageProvider)));
    }
  }

  void _tap(KNotification n) {
    if (n.url == null) {
      if (!n.isRead) unawaited(_read(n.id));
      return;
    }
    // The page opens at once; a failed "read" only leaves the number on the bell.
    if (!n.isRead) _bell.markRead(n.id).ignore();
    Navigator.of(context).pop(n.url);
  }

  @override
  Widget build(BuildContext context) {
    final language = ref.watch(appLanguageProvider);
    final inbox = ref.watch(notificationsProvider(widget.app));
    final items = inbox?.items ?? const <KNotification>[];
    return Scaffold(
      appBar: AppBar(title: Text(_Text.title.of(language))),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () => _bell.refresh(force: true),
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.page, vertical: 12),
            children: [
              if ((inbox?.unread ?? 0) > 0)
                Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: TextButton(key: const Key('notifications.readAll'), onPressed: _read, child: Text(_Text.readAll.of(language))),
                ),
              if (items.isEmpty)
                KEmptyState(title: _Text.none.of(language), icon: KinanIcon.bell)
              else
                for (final n in items)
                  Padding(
                    padding: const EdgeInsetsDirectional.only(bottom: 8),
                    child: _Line(n, language: language, onTap: () => _tap(n)),
                  ),
              ?widget.footer,
            ],
          ),
        ),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const _Line(this.n, {required this.language, required this.onTap});
  final KNotification n;
  final String language;
  final VoidCallback onTap;

  String _own(String en, String? ar) => language == 'ar' ? ar ?? en : europeanText(en, language) ?? en;

  /// The time today, the day before that. Latin digits in every language, as everywhere in Kinan.
  String _when() {
    final at = n.at?.toLocal();
    if (at == null) return '';
    final now = DateTime.now();
    final today = at.year == now.year && at.month == now.month && at.day == now.day;
    return today ? DateFormat('HH:mm', 'en').format(at) : DateFormat.MMMMd(language == 'en' ? 'en_GB' : language).format(at);
  }

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    final body = _own(n.body, n.bodyAr);
    return Material(
      color: n.isRead ? k.surface : k.jadeSoft,
      shape: RoundedRectangleBorder(
        borderRadius: AppRadius.md,
        side: BorderSide(color: k.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        key: Key('notification.${n.id}'),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: 14, vertical: 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 4,
            children: [
              Text(_own(n.title, n.titleAr), style: type.body(weight: n.isRead ? FontWeight.w600 : FontWeight.w700)),
              if (body.isNotEmpty) Text(body, style: type.body(size: 14)),
              Text(
                [
                  if (!n.isRead) _Text.unread.of(language),
                  if (n.announcement) _Text.fromKinan.of(language),
                  _when(),
                ].where((s) => s.isNotEmpty).join(' · '),
                style: type.body(size: 13, color: k.muted),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
