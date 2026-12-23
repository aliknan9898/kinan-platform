// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';
import 'dart:math';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_device/site_links.dart';
import 'package:share_plus/share_plus.dart';

import 'data/reels_device_store.dart';
import 'data/reels_repository_impl.dart';
import 'domain/reel.dart';
import 'domain/taste.dart';

final reelsRepositoryProvider = Provider<ReelsRepository>(
  (ref) => ReelsRepositoryImpl(raw: ref.watch(apiClientProvider), origin: ref.watch(siteOriginProvider)),
);
final reelsStoreProvider = Provider<ReelsDeviceStore>((ref) => PreferencesReelsStore(ref.watch(preferencesStoreProvider)));

/// Opens the system share sheet. Overridden in tests.
final shareLinkProvider = Provider<Future<void> Function(Uri url, String title, Rect origin)>(
  (ref) =>
      (url, title, origin) => SharePlus.instance.share(ShareParams(uri: url, title: title, sharePositionOrigin: origin)),
);

/// The signed-in customer's id, or null for a guest. Changing it reloads everything below.
final viewerIdProvider = Provider<String?>((ref) => ref.watch(sessionProvider).user?.id);

final configurationProvider = FutureProvider<(ReelsConfig, ShopRates)>(
  (ref) => ref.watch(reelsRepositoryProvider).configuration(),
  retry: (_, _) => null,
);

// ---------- the viewer: taste, likes, saved products, followed shops ----------

final viewerProvider = AsyncNotifierProvider<ViewerController, Viewer>(ViewerController.new, retry: (_, _) => null);

class ViewerController extends AsyncNotifier<Viewer> {
  static const batch = 12;
  final _events = <({ReelEvent event, String productId})>[];
  GuestTaste _guest = const GuestTaste();
  Timer? _timer;

  ReelsRepository get _repo => ref.read(reelsRepositoryProvider);
  ReelsDeviceStore get _store => ref.read(reelsStoreProvider);
  bool get _member => state.value?.member ?? false;

  @override
  Future<Viewer> build() async {
    final member = ref.watch(viewerIdProvider) != null;
    _events.clear(); // never one account's events under another
    _timer?.cancel();
    ref.onDispose(() => _timer?.cancel());
    _guest = await _store.taste();
    if (!member) return _asGuest();
    AccountPrefs prefs;
    try {
      if (_guest.isEmpty) {
        prefs = await _repo.prefs();
      } else {
        // What was chosen on this phone joins the account once.
        prefs = await _repo.join(_guest);
        _guest = const GuestTaste();
        await _store.setTaste(_guest);
      }
    } catch (_) {
      prefs = const AccountPrefs(); // the reels still play; the guest taste is kept for the next start
    }
    Future<Set<String>> quietly(Future<Set<String>> f) => f.catchError((Object _) => <String>{});
    final (followed, saved) = await (quietly(_repo.followed()), quietly(_repo.saved())).wait;
    return Viewer(
      member: true,
      personalized: prefs.personalized,
      interests: prefs.interests,
      liked: prefs.liked.toSet(),
      followed: followed,
      saved: saved,
    );
  }

  Viewer _asGuest() => Viewer(personalized: _guest.personalized, interests: _guest.interests, liked: _guest.liked.toSet());

  /// Sent with the feed request; null when signed in.
  GuestTaste? get guestTaste => _member ? null : _guest;

  Future<void> _setGuest(GuestTaste next) async {
    _guest = next;
    state = AsyncData(_asGuest());
    await _store.setTaste(next);
  }

  void track(ReelEvent event, ReelProduct p) {
    if (!state.hasValue) return;
    if (!_member) {
      _setGuest(_guest.after(event, productId: p.id, category: p.category, now: DateTime.now())).ignore();
      return;
    }
    _events.add((event: event, productId: p.id));
    if (_events.length >= batch) {
      flush();
    } else {
      _timer ??= Timer(const Duration(seconds: 5), flush);
    }
  }

  void flush() {
    _timer?.cancel();
    _timer = null;
    if (_events.isEmpty) return;
    final sent = List.of(_events);
    _events.clear();
    _repo.sendEvents(sent).ignore(); // statistics: a lost batch is not worth stopping for
  }

  void like(ReelProduct p, {required bool on}) {
    final v = state.value;
    if (v == null || v.liked.contains(p.id) == on) return;
    if (v.member) state = AsyncData(v.copyWith(liked: _with(v.liked, p.id, on)));
    track(on ? ReelEvent.like : ReelEvent.unlike, p);
  }

  static Set<String> _with(Set<String> s, String id, bool on) => on ? {...s, id} : ({...s}..remove(id));

  /// Answers whether it is saved now. Signed-in only.
  Future<bool> toggleSaved(ReelProduct p) async {
    final on = !state.requireValue.saved.contains(p.id);
    await _repo.save(p.id, on: on);
    final v = state.requireValue;
    state = AsyncData(v.copyWith(saved: _with(v.saved, p.id, on)));
    if (on) track(ReelEvent.save, p);
    return on;
  }

  /// Answers whether it is followed now. Signed-in only.
  Future<bool> toggleFollow(ReelShop shop) async {
    final on = !state.requireValue.followed.contains(shop.id);
    await _repo.follow(shop.id, on: on);
    final v = state.requireValue;
    state = AsyncData(v.copyWith(followed: _with(v.followed, shop.id, on)));
    return on;
  }

  Future<void> setPersonalized({required bool on}) async {
    if (!_member) return _setGuest(_guest.copyWith(personalized: on));
    _apply(await _repo.setPrefs(personalized: on));
  }

  Future<void> setInterests(List<String> interests) async {
    if (!_member) return _setGuest(_guest.copyWith(interests: interests));
    _apply(await _repo.setPrefs(interests: interests));
  }

  Future<void> reset() async {
    if (_member) {
      _apply(await _repo.resetPrefs());
    } else {
      await _setGuest(GuestTaste(personalized: _guest.personalized));
    }
    await _store.setSeen(const []);
    await _store.setOnboarded(done: false);
  }

  void _apply(AccountPrefs p) =>
      state = AsyncData(state.requireValue.copyWith(personalized: p.personalized, interests: p.interests, liked: p.liked.toSet()));
}

// ---------- the feed ----------

enum FeedStatus { loading, ready, empty, paused, failed }

class FeedState {
  const FeedState({this.status = FeedStatus.loading, this.reels = const [], this.query = '', this.cycled = 0, this.run = 0});
  final FeedStatus status;
  final List<Reel> reels;
  final String query;

  /// Grows each time the feed starts again from reels already seen (the screen tells the viewer once each time).
  final int cycled;

  /// Grows each time the feed starts again from the top.
  final int run;

  FeedState copyWith({FeedStatus? status, List<Reel>? reels, int? cycled}) =>
      FeedState(status: status ?? this.status, reels: reels ?? this.reels, query: query, cycled: cycled ?? this.cycled, run: run);
}

final feedProvider = NotifierProvider<FeedController, FeedState>(FeedController.new);

class FeedController extends Notifier<FeedState> {
  static const seenMax = 400;
  final int _seed = Random().nextInt(1000000000);
  int _generation = 0;
  bool _loading = false, _more = true;
  String? _start;
  List<String>? _seen;

  @override
  FeedState build() => const FeedState();

  /// Starts again from the top. [start]: the reel of a shared link, shown first.
  Future<void> restart({String? query, String? start}) {
    _generation++;
    _loading = false;
    _more = true;
    _start = start;
    state = FeedState(query: query ?? state.query, run: _generation);
    return load();
  }

  /// After sign-out or a reset nothing seen before counts.
  void forgetSeen() => _seen = null;

  Future<void> load() async {
    if (_loading || !_more) return;
    _loading = true;
    final generation = _generation;
    try {
      _seen ??= await ref.read(reelsStoreProvider).seen();
      if (generation != _generation) return;
      final shown = [for (final r in state.reels) r.product.id];
      // A search shows every match, including reels already watched.
      final seen = {if (state.query.isEmpty) ..._seen!, ...shown}.toList();
      final page = await ref
          .read(reelsRepositoryProvider)
          .feed(
            FeedRequest(
              seen: seen.length > seenMax ? seen.sublist(seen.length - seenMax) : seen,
              seed: _seed,
              query: state.query,
              start: _start,
              guest: ref.read(viewerProvider.notifier).guestTaste,
            ),
          );
      if (generation != _generation) return;
      _start = null;
      if (!page.enabled) {
        _more = false;
        state = state.copyWith(status: FeedStatus.paused, reels: const []);
        return;
      }
      final have = shown.toSet();
      final fresh = page.reels.where((r) => r.product.images.isNotEmpty && have.add(r.product.id)).toList();
      if (state.query.isNotEmpty && page.cycled) {
        _more = false; // every match was shown
        if (state.reels.isEmpty) state = state.copyWith(status: FeedStatus.empty);
        return;
      }
      _more = page.more && fresh.isNotEmpty;
      final reels = [...state.reels, ...fresh];
      state = state.copyWith(
        status: reels.isEmpty ? FeedStatus.empty : FeedStatus.ready,
        reels: reels,
        cycled: page.cycled && fresh.isNotEmpty && state.reels.isNotEmpty ? state.cycled + 1 : null,
      );
    } catch (_) {
      if (generation == _generation && state.reels.isEmpty) state = state.copyWith(status: FeedStatus.failed);
    } finally {
      if (generation == _generation) _loading = false;
    }
  }

  void watched(String productId) {
    final seen = [...?_seen?.where((x) => x != productId), productId];
    _seen = seen.length > seenMax ? seen.sublist(seen.length - seenMax) : seen;
    ref.read(reelsStoreProvider).setSeen(_seen!).ignore();
  }

  void hide(Reel reel) {
    final reels = state.reels.where((r) => r.product.id != reel.product.id).toList();
    state = state.copyWith(reels: reels, status: reels.isEmpty ? FeedStatus.loading : null);
    if (reels.isEmpty) {
      if (_more) {
        load();
      } else {
        state = state.copyWith(status: FeedStatus.empty);
      }
    }
  }

  void showAgain(Reel reel, int index) {
    if (state.reels.any((r) => r.product.id == reel.product.id)) return;
    state = state.copyWith(status: FeedStatus.ready, reels: [...state.reels]..insert(min(index, state.reels.length), reel));
  }
}

// ---------- the cart: the customer's own Kinan cart ----------

/// Signed in, the cart is the account's (the same one the shop app restores). A guest's stays on the phone until the
/// shop takes it over. Paying happens in the shop.
final cartProvider = AsyncNotifierProvider<CartController, List<CartLine>>(CartController.new, retry: (_, _) => null);

class CartController extends AsyncNotifier<List<CartLine>> {
  bool get _member => ref.read(viewerIdProvider) != null;
  Future<void> _last = Future.value();

  @override
  Future<List<CartLine>> build() async {
    final member = ref.watch(viewerIdProvider) != null;
    final store = ref.read(reelsStoreProvider);
    final onPhone = await store.cart();
    if (!member) return onPhone;
    final repo = ref.read(reelsRepositoryProvider);
    var lines = await repo.cart();
    if (onPhone.isNotEmpty) {
      lines = onPhone.fold(lines, CartLine.merge);
      await repo.setCart(lines);
      await store.setCart(const []);
    }
    return lines;
  }

  /// One change at a time: two quick taps never overwrite each other.
  Future<void> add(CartLine line) => _last = _last.catchError((Object _) {}).then((_) => _add(line));

  Future<void> _add(CartLine line) async {
    if (_member) {
      // The shop may have changed it since: read, merge, write.
      final repo = ref.read(reelsRepositoryProvider);
      final lines = CartLine.merge(await repo.cart(), line);
      await repo.setCart(lines);
      state = AsyncData(lines);
    } else {
      final store = ref.read(reelsStoreProvider);
      final lines = CartLine.merge(await store.cart(), line);
      await store.setCart(lines);
      state = AsyncData(lines);
    }
  }

  /// The shop page to open. The browser has its own cart, so the lines go along in the link.
  String get shopLink => CartLine.shopLink(state.value ?? const []);

  /// A guest's cart now lives in the shop.
  Future<void> handedOver() async {
    if (_member) return;
    await ref.read(reelsStoreProvider).setCart(const []);
    state = const AsyncData([]);
  }
}
