// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:kinan_core/core/notifications/notifications_bell.dart';
import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import 'package:kinan_account/l10n/account_localizations.dart';
import 'package:kinan_account/report_sheet.dart';

import '../../../core/reels_errors.dart';
import '../../../core/reels_paths.dart';
import '../../../core/reels_theme.dart';
import '../../../l10n/reels_localizations.dart';
import '../domain/reel.dart';
import '../domain/taste.dart';
import '../feed_module.dart';
import 'reel_view.dart';
import 'sheets.dart';

/// The dark page with the spinner.
class ReelsLoading extends StatelessWidget {
  const ReelsLoading({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Stage.background,
    body: Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        spacing: 14,
        children: [
          const SizedBox.square(dimension: 40, child: CircularProgressIndicator(color: Stage.accent, strokeWidth: 4)),
          StageText(ReelsLocalizations.of(context).loading),
        ],
      ),
    ),
  );
}

/// The feed: one reel per screen, swipe up for the next.
class FeedScreen extends ConsumerStatefulWidget {
  const FeedScreen({
    super.key,
    required this.onSignIn,
    required this.onSignOut,
    required this.onDeleteAccount,
    required this.onRetry,
    this.startProduct,
  });
  final VoidCallback onSignIn;
  final Future<void> Function() onSignOut;

  /// Opens "Delete account".
  final VoidCallback onDeleteAccount;

  /// Checks the session again when that failed; true when it does (this page then starts over).
  final bool Function() onRetry;

  /// The reel of a shared link: shown first.
  final String? startProduct;

  @override
  ConsumerState<FeedScreen> createState() => _FeedScreenState();
}

class _FeedScreenState extends ConsumerState<FeedScreen> with WidgetsBindingObserver {
  final _pages = PageController(keepPage: false); // a new feed starts at its first reel
  final _shared = <String, int>{}, _likesBefore = <String, bool>{}, _savesBefore = <String, bool>{};
  final _finished = <String>{};
  int _index = 0, _sheets = 0, _run = 0;
  DateTime _entered = DateTime.now();
  String? _onScreen;
  bool _inFront = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance
      ..addObserver(this)
      ..addPostFrameCallback((_) => _begin(ask: true));
  }

  @override
  void didUpdateWidget(FeedScreen old) {
    super.didUpdateWidget(old);
    if (widget.startProduct != null && widget.startProduct != old.startProduct) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _begin(ask: false));
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _pages.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final inFront = state == AppLifecycleState.resumed;
    if (inFront == _inFront) return;
    setState(() => _inFront = inFront);
    if (!inFront) ref.read(viewerProvider.notifier).flush();
  }

  /// Who is watching, then their interests (once), then the reels.
  Future<void> _begin({required bool ask}) async {
    if (!mounted) return;
    final run = ++_run;
    final start = widget.startProduct;
    try {
      final (config, _) = await ref.read(configurationProvider.future);
      await ref.read(viewerProvider.future);
      final asked = await ref.read(reelsStoreProvider).onboarded();
      if (!mounted || run != _run) return;
      if (ask && !asked && start == null && config.enabled && config.live.isNotEmpty) await _askInterests(config.live);
    } catch (_) {
      // The feed itself says when there is no connection.
    }
    if (mounted && run == _run) await ref.read(feedProvider.notifier).restart(start: start);
  }

  Future<void> _askInterests(List<ReelCategory> categories) async {
    await _sheet<bool>(InterestsSheet(categories: categories));
    await ref.read(reelsStoreProvider).setOnboarded(done: true);
  }

  Future<void> _report(ReelProduct p) async {
    setState(() => _sheets++);
    try {
      final sent = await showReportSheet(context, kind: ReportKind.reel, id: p.id);
      if (sent && mounted) _toast(AccountLocalizations.of(context).reportSent);
    } finally {
      if (mounted) setState(() => _sheets--);
    }
  }

  Future<T?> _sheet<T>(Widget child) async {
    setState(() => _sheets++);
    try {
      return await showReelsSheet<T>(context, child);
    } finally {
      if (mounted) setState(() => _sheets--);
    }
  }

  // ---------- what is on screen ----------

  void _shows(List<Reel> reels, int index) {
    final id = index < reels.length ? reels[index].product.id : null;
    if (id == _onScreen) return;
    final viewer = ref.read(viewerProvider.notifier);
    final before = _onScreen;
    final dwell = DateTime.now().difference(_entered);
    if (before != null && dwell < const Duration(milliseconds: 1500) && !_finished.contains(before)) {
      final skipped = reels.where((r) => r.product.id == before).firstOrNull;
      if (skipped != null) viewer.track(ReelEvent.fastSkip, skipped.product);
    }
    _onScreen = id;
    _entered = DateTime.now();
    if (id == null) return;
    final feed = ref.read(feedProvider.notifier)..watched(id);
    if (index >= reels.length - 3) feed.load();
    _prefetch(reels, index);
  }

  void _prefetch(List<Reel> reels, int index) {
    final size = MediaQuery.sizeOf(context).width;
    final width = ((size > 560 ? 560 : size) * MediaQuery.devicePixelRatioOf(context)).round();
    for (final r in reels.skip(index + 1).take(2)) {
      for (final u in r.product.images.take(2)) {
        final url = imageUrlFor(u, width);
        if (url != null) precacheImage(ResizeImage(NetworkImage(url), width: width), context, onError: (_, _) {}).ignore();
      }
    }
  }

  // ---------- actions ----------

  void _toast(String text, {String? action, VoidCallback? onAction, int ms = 2600}) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          key: const Key('toast'),
          content: Text(text),
          duration: Duration(milliseconds: ms),
          persist: false,
          margin: const EdgeInsets.fromLTRB(16, 0, 16, 76),
          action: action == null ? null : SnackBarAction(label: action, onPressed: onAction!),
        ),
      );
  }

  String _error(Object e) => reelsErrorText(AppLocalizations.of(context), ref.read(appLanguageProvider), e);

  /// Runs [action] for signed-in customers; guests are told why and offered to sign in.
  Future<void> _members(String why, Future<void> Function() action) async {
    if (ref.read(viewerIdProvider) == null) {
      return _toast(why, action: ReelsLocalizations.of(context).signIn, onAction: widget.onSignIn, ms: 4000);
    }
    try {
      await action();
    } catch (e) {
      if (mounted) _toast(_error(e));
    }
  }

  Future<void> _share(ReelProduct p, Rect from) async {
    setState(() => _shared.update(p.id, (n) => n + 1, ifAbsent: () => 1));
    ref.read(viewerProvider.notifier).track(ReelEvent.share, p);
    final url = ref.read(siteOriginProvider).resolve('/reels').replace(queryParameters: {'r': p.id});
    try {
      await ref.read(shareLinkProvider)(url, p.titleIn(ref.read(appLanguageProvider)), from);
    } catch (e) {
      if (mounted) _toast(_error(e));
    }
  }

  void _notInterested(Reel reel, int index) {
    final t = ReelsLocalizations.of(context);
    ref.read(viewerProvider.notifier).track(ReelEvent.notInterested, reel.product);
    _onScreen = null; // leaving it is not a "skip"
    ref.read(feedProvider.notifier).hide(reel);
    _toast(
      t.fewer,
      action: t.undo,
      ms: 5000,
      onAction: () {
        ref.read(feedProvider.notifier).showAgain(reel, index);
        if (_pages.hasClients) _pages.jumpToPage(index);
      },
    );
  }

  Future<void> _quickBuy(ReelProduct p, QuickBuy what, String Function(Money price) show) async {
    final only = p.onlyChoice;
    if (only != null) return _toCart(p, only, 1, what);
    ref.read(viewerProvider.notifier).track(ReelEvent.openProductSheet, p);
    final r = await _sheet<(QuickBuy, ReelSku, int)>(QuickBuySheet(product: p, first: what, show: (sku) => show(sku?.price ?? p.price)));
    if (r != null && mounted) await _toCart(p, r.$2, r.$3, r.$1);
  }

  Future<void> _toCart(ReelProduct p, ReelSku sku, int qty, QuickBuy what) async {
    final t = ReelsLocalizations.of(context);
    final viewer = ref.read(viewerProvider.notifier);
    try {
      await ref.read(cartProvider.notifier).add(CartLine(listingId: p.id, skuId: sku.id, qty: qty, title: p.title));
    } catch (e) {
      if (mounted) _toast(_error(e));
      return;
    }
    viewer.track(ReelEvent.addToCart, p);
    if (!mounted) return;
    if (what == QuickBuy.buy) return _openCart();
    _toast(t.addedToCart, action: t.viewCart, onAction: _openCart, ms: 5000);
  }

  Future<void> _openCart() async {
    ref.read(viewerProvider.notifier).flush();
    final cart = ref.read(cartProvider.notifier);
    try {
      await ref.read(openSitePageProvider)(cart.shopLink);
      await cart.handedOver();
    } catch (e) {
      if (mounted) _toast(_error(e));
    }
  }

  Future<void> _search(List<ReelCategory> categories) async {
    final words = await _sheet<String>(SearchSheet(query: ref.read(feedProvider).query, categories: categories));
    if (words != null) await ref.read(feedProvider.notifier).restart(query: words);
  }

  Future<void> _settings() async {
    final t = ReelsLocalizations.of(context);
    final action = await _sheet<SettingsAction>(const SettingsSheet());
    if (!mounted) return;
    final feed = ref.read(feedProvider.notifier);
    switch (action) {
      case SettingsAction.signIn:
        widget.onSignIn();
      case SettingsAction.signOut:
        await widget.onSignOut();
      case SettingsAction.deleteAccount:
        widget.onDeleteAccount();
      case SettingsAction.cart:
        await _openCart();
      case SettingsAction.editInterests:
        await _askInterests(ref.read(configurationProvider).value?.$1.live ?? const []);
        await feed.restart();
      case SettingsAction.reset:
        try {
          await ref.read(viewerProvider.notifier).reset();
        } catch (e) {
          if (mounted) _toast(_error(e));
          return;
        }
        feed.forgetSeen();
        if (mounted) _toast(t.feedReset);
        await feed.restart();
      case null:
        break;
    }
  }

  // ---------- the page ----------

  @override
  Widget build(BuildContext context) {
    final t = ReelsLocalizations.of(context);
    ref
      ..listen(viewerIdProvider, (_, _) {
        // Another person: nothing of the one before stays on screen.
        ref.read(feedProvider.notifier).forgetSeen();
        _likesBefore.clear();
        _savesBefore.clear();
        _shared.clear();
        WidgetsBinding.instance.addPostFrameCallback((_) => _begin(ask: false));
      })
      // Kept alive: a guest's cart joins the account's at sign-in, not when the cart is next opened.
      ..listen(cartProvider, (_, _) {})
      ..listen(feedProvider, (old, next) {
        if (next.cycled > (old?.cycled ?? 0)) _toast(t.cycled);
        if (next.run != old?.run || next.reels.isEmpty) {
          _index = 0;
          _onScreen = null;
          _finished.clear();
        }
      });
    final feed = ref.watch(feedProvider);
    final (config, rates) = ref.watch(configurationProvider).value ?? (const ReelsConfig(), const ShopRates());
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: ReelsTheme.overlay,
      child: Scaffold(
        backgroundColor: Stage.background,
        resizeToAvoidBottomInset: false,
        body: Stack(
          fit: StackFit.expand,
          children: [
            switch (feed.status) {
              FeedStatus.loading => const ReelsLoading(),
              // A new feed is a new page view: it never opens where the one before was left.
              FeedStatus.ready => KeyedSubtree(key: ValueKey(feed.run), child: _reels(feed.reels, config, rates)),
              _ => _empty(feed, t),
            },
            _top(feed, config, t),
          ],
        ),
      ),
    );
  }

  Widget _reels(List<Reel> reels, ReelsConfig config, ShopRates rates) {
    final viewer = ref.watch(viewerProvider).value ?? const Viewer();
    final language = ref.watch(appLanguageProvider);
    final country = ref.watch(deliveryCountryProvider);
    final t = ReelsLocalizations.of(context);
    String show(Money m) => formatMoney(rates.show(m, country));
    final index = _index.clamp(0, reels.length - 1);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _shows(reels, index);
    });
    return PageView.builder(
      key: const Key('feed'),
      controller: _pages,
      scrollDirection: Axis.vertical,
      onPageChanged: (i) => setState(() => _index = i),
      itemCount: reels.length,
      itemBuilder: (_, i) {
        final r = reels[i];
        final p = r.product;
        final liked = viewer.liked.contains(p.id), saved = viewer.saved.contains(p.id);
        // The server's counts include an account's own like and save; a change made here is added on top. A guest's
        // like lives on this phone only.
        final likedBefore = _likesBefore.putIfAbsent(p.id, () => viewer.member && liked);
        final savedBefore = _savesBefore.putIfAbsent(p.id, () => saved);
        int counted(int n, bool before, bool now) => n + (now ? 1 : 0) - (before ? 1 : 0);
        return ReelView(
          key: ValueKey(p.id),
          reel: r,
          playing: i == index && _inFront && _sheets == 0 && (ModalRoute.of(context)?.isCurrent ?? true),
          language: language,
          price: show(p.price),
          was: p.was == null || p.was!.minor <= p.price.minor ? null : show(p.was!),
          categoryName: p.category == null ? null : config.nameOf(p.category!, language),
          counts: ReelCounts(
            likes: counted(r.counts.likes, likedBefore, liked),
            saves: counted(r.counts.saves, savedBefore, saved),
            shares: r.counts.shares + (_shared[p.id] ?? 0),
          ),
          liked: liked,
          saved: saved,
          followed: p.shop != null && viewer.followed.contains(p.shop!.id),
          actions: ReelActions(
            onLike: (on) => ref.read(viewerProvider.notifier).like(p, on: on),
            onSave: () => _members(t.signInToSave, () async {
              final on = await ref.read(viewerProvider.notifier).toggleSaved(p);
              if (mounted) _toast(on ? t.saved : t.unsaved);
            }),
            onFollow: () => _members(t.signInToFollow, () async {
              final on = await ref.read(viewerProvider.notifier).toggleFollow(p.shop!);
              if (mounted) _toast(on ? t.following : t.unfollowed);
            }),
            onShare: (from) => _share(p, from),
            onOpenShop: () => ref.read(openSitePageProvider)(SitePages.shopPage(p.shop!.id)),
            onNotInterested: () => _notInterested(r, i),
            onReport: () => _report(p),
            onBuy: () => _quickBuy(p, QuickBuy.buy, show),
            onAddToCart: () => _quickBuy(p, QuickBuy.add, show),
            onDdp: () => _toast(t.ddp, ms: 5000),
            onPaused: () => _toast(t.pausedNow, ms: 900),
            onLoop: (n) {
              if (n > 2) return;
              _finished.add(p.id);
              ref.read(viewerProvider.notifier).track(n == 1 ? ReelEvent.watchComplete : ReelEvent.replay, p);
            },
          ),
        );
      },
    );
  }

  Widget _empty(FeedState feed, ReelsLocalizations t) {
    final failed = feed.status == FeedStatus.failed;
    final searching = feed.query.isNotEmpty;
    final (head, body) = failed
        ? (t.loadFailed, '')
        : feed.status == FeedStatus.paused
        ? (t.paused, t.newProducts)
        : searching
        ? (t.noMatch(feed.query), t.tryOtherWords)
        : (t.noReels, t.newProducts);
    return Center(
      child: SingleChildScrollView(
        key: const Key('feed.empty'),
        padding: const EdgeInsetsDirectional.all(24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            spacing: 14,
            children: [
              KObject(
                failed
                    ? KArt.offline
                    : searching
                    ? KArt.search
                    : KArt.waiting,
                size: 132,
              ),
              StageText(head, heading: true),
              if (body.isNotEmpty) StageText(body),
              if (failed) KButton(key: const Key('feed.retry'), label: t.tryAgain, onPressed: () => _retry()),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  backgroundColor: const Color(0x1FFFFFFF),
                  side: const BorderSide(color: Stage.glassLine),
                  minimumSize: const Size(48, 48),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                onPressed: () => ref.read(openSitePageProvider)(SitePages.shop),
                child: KActionLabel(t.openShop),
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// No connection at start also meant no names, rates or account choices: ask for those again too.
  Future<void> _retry() async {
    if (ref.read(configurationProvider).hasError) ref.invalidate(configurationProvider);
    if (ref.read(viewerProvider).hasError) ref.invalidate(viewerProvider);
    if (ref.read(cartProvider).hasError) ref.invalidate(cartProvider);
    if (!widget.onRetry()) await _begin(ask: true);
  }

  Widget _top(FeedState feed, ReelsConfig config, ReelsLocalizations t) {
    final style = IconButton.styleFrom(
      backgroundColor: const Color(0x1AFFFFFF),
      foregroundColor: Colors.white,
      minimumSize: const Size(48, 48),
    );
    return Align(
      alignment: Alignment.topCenter,
      child: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xC70B1210), Color(0x000B1210)]),
        ),
        child: SafeArea(
          bottom: false,
          minimum: const EdgeInsets.only(top: 10),
          child: Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(14, 0, 14, 10),
            child: Row(
              spacing: 12,
              children: [
                IconButton(
                  key: const Key('top.search'),
                  tooltip: t.searchReels,
                  style: style,
                  icon: const Icon(Icons.search),
                  onPressed: () => _search(config.live),
                ),
                Expanded(
                  child: feed.query.isEmpty
                      ? const SizedBox.shrink()
                      : Center(
                          child: Container(
                            key: const Key('top.query'),
                            padding: const EdgeInsetsDirectional.only(start: 14),
                            decoration: const BoxDecoration(color: Color(0x8C07192C), borderRadius: AppRadius.pill),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Flexible(
                                  child: GestureDetector(
                                    onTap: () => _search(config.live),
                                    child: Text(
                                      feed.query,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: KinanType.of(context).body(weight: FontWeight.w600, color: Colors.white, height: 1.3),
                                    ),
                                  ),
                                ),
                                IconButton(
                                  key: const Key('top.clear'),
                                  tooltip: t.clearSearch,
                                  color: Colors.white,
                                  icon: const Icon(Icons.close, size: 20),
                                  onPressed: () => ref.read(feedProvider.notifier).restart(query: ''),
                                ),
                              ],
                            ),
                          ),
                        ),
                ),
                KNotificationsBell(
                  app: 'reels',
                  size: 48,
                  color: Colors.white,
                  // Orders and offers are Kinan Shop's pages: the phone opens that app when it is installed, else the site.
                  onOpen: (_, url) {
                    if (!url.startsWith('/reels')) unawaited(ref.read(openSitePageProvider)(url));
                  },
                ),
                IconButton(
                  key: const Key('top.settings'),
                  tooltip: t.settings,
                  style: style,
                  icon: const Icon(Icons.tune),
                  onPressed: _settings,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
