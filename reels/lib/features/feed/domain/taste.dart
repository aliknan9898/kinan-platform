// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:math';

import 'reel.dart';

/// What a viewer does with a reel. The names are the server's (`WEIGHTS` in src/services/storefront/reels.js).
enum ReelEvent {
  addToCart('add_to_cart', 6),
  save('save', 4.5),
  openProductSheet('open_product_sheet', 4),
  share('share', 3.5),
  like('like', 3),
  unlike('unlike', 0),
  watchComplete('watch_complete', 2.5),
  replay('replay', 2),
  fastSkip('fast_skip', -1.5),
  notInterested('not_interested', -8);

  const ReelEvent(this.wire, this.weight);
  final String wire;
  final double weight;
}

/// A guest's taste. It stays on this phone (the server stores nothing for guests): sent with each feed request, and
/// joined to the account once at sign-in. Same shape as the website's `kinan_reels_sig`.
class GuestTaste {
  const GuestTaste({
    this.personalized = true,
    this.interests = const [],
    this.categories = const {},
    this.notInterested = const [],
    this.liked = const [],
  });

  factory GuestTaste.fromJson(Map<String, dynamic> j) {
    List<String> strings(Object? v) => v is List ? v.whereType<String>().toList() : const [];
    return GuestTaste(
      personalized: j['personalized'] != false,
      interests: strings(j['interests']),
      notInterested: strings(j['not_interested']),
      liked: strings(j['liked']),
      categories: {
        if (j['cats'] case final Map<String, dynamic> m)
          for (final MapEntry(:key, :value) in m.entries)
            if (value case [final num score, final num at]) key: (score.toDouble(), at.toInt()),
      },
    );
  }

  final bool personalized;
  final List<String> interests, notInterested, liked;

  /// Category → (score, when it was last changed, ms).
  final Map<String, (double, int)> categories;

  static const _halfLifeMs = 14 * 86400000;
  static const _listMax = 300;

  /// The server reads at most 6000 characters of a guest's taste: more and it would ignore all of it.
  static const _sentMax = 150;

  bool get isEmpty => personalized && interests.isEmpty && categories.isEmpty && notInterested.isEmpty && liked.isEmpty;

  GuestTaste copyWith({bool? personalized, List<String>? interests}) => GuestTaste(
    personalized: personalized ?? this.personalized,
    interests: interests ?? this.interests,
    categories: categories,
    notInterested: notInterested,
    liked: liked,
  );

  GuestTaste after(ReelEvent event, {required String productId, String? category, required DateTime now}) {
    final at = now.millisecondsSinceEpoch;
    final cats = {...categories};
    if (event.weight != 0 && personalized && category != null) {
      final (score, since) = cats[category] ?? (0.0, at);
      final old = score * pow(.5, (at - since) / _halfLifeMs);
      cats[category] = ((((old + event.weight) * 100).round() / 100).clamp(-60, 120).toDouble(), at);
    }
    List<String> put(List<String> l) {
      final next = [...l.where((x) => x != productId), productId];
      return next.length > _listMax ? next.sublist(next.length - _listMax) : next;
    }

    return GuestTaste(
      personalized: personalized,
      interests: interests,
      categories: cats,
      notInterested: event == ReelEvent.notInterested ? put(notInterested) : notInterested,
      liked: switch (event) {
        ReelEvent.like => put(liked),
        ReelEvent.unlike => [...liked.where((x) => x != productId)],
        _ => liked,
      },
    );
  }

  Map<String, dynamic> toJson() => {
    'personalized': personalized,
    'interests': interests,
    'cats': {
      for (final MapEntry(:key, :value) in categories.entries) key: [value.$1, value.$2],
    },
    'not_interested': notInterested,
    'liked': liked,
  };

  /// For the feed request: what the feed uses, within the server's limit.
  Map<String, dynamic> toFeedJson() => {
    ...toJson()..remove('liked'),
    'not_interested': notInterested.length > _sentMax ? notInterested.sublist(notInterested.length - _sentMax) : notInterested,
  };
}

/// The viewer as the screen needs it, guest or signed in.
class Viewer {
  const Viewer({
    this.member = false,
    this.personalized = true,
    this.interests = const [],
    this.liked = const {},
    this.saved = const {},
    this.followed = const {},
  });
  final bool member, personalized;
  final List<String> interests;
  final Set<String> liked, saved, followed;

  Viewer copyWith({bool? personalized, List<String>? interests, Set<String>? liked, Set<String>? saved, Set<String>? followed}) => Viewer(
    member: member,
    personalized: personalized ?? this.personalized,
    interests: interests ?? this.interests,
    liked: liked ?? this.liked,
    saved: saved ?? this.saved,
    followed: followed ?? this.followed,
  );
}

/// The account's choices (`prefsView` on the server).
class AccountPrefs {
  const AccountPrefs({this.personalized = true, this.interests = const [], this.liked = const []});
  final bool personalized;
  final List<String> interests, liked;
}

class CartLine {
  const CartLine({required this.listingId, required this.skuId, required this.qty, required this.title});
  final String listingId, skuId, title;
  final int qty;

  static const maxQty = 999;

  /// The same product and variant is one line; the quantity grows. Same rule as the website's cart.
  static List<CartLine> merge(List<CartLine> cart, CartLine added) {
    final i = cart.indexWhere((x) => x.listingId == added.listingId && x.skuId == added.skuId);
    if (i < 0) return [...cart, added];
    final line = cart[i];
    return [
      ...cart.take(i),
      CartLine(listingId: line.listingId, skuId: line.skuId, qty: min(maxQty, line.qty + added.qty), title: line.title),
      ...cart.skip(i + 1),
    ];
  }

  /// The shop page that puts these products in the browser's cart. The shop reads at most 30 lines from a link.
  static String shopLink(List<CartLine> cart) {
    final lines = cart.where((l) => l.skuId.isNotEmpty).toList();
    if (lines.isEmpty) return '/shop#/cart';
    final last = lines.length > 30 ? lines.sublist(lines.length - 30) : lines;
    return '/shop#/add/${last.map((l) => '${Uri.encodeComponent(l.listingId)}~${Uri.encodeComponent(l.skuId)}').join(',')}';
  }
}

abstract interface class ReelsRepository {
  Future<(ReelsConfig, ShopRates)> configuration();
  Future<FeedPage> feed(FeedRequest request);
  Future<void> sendEvents(List<({ReelEvent event, String productId})> events);
  Future<AccountPrefs> prefs();
  Future<AccountPrefs> setPrefs({bool? personalized, List<String>? interests});
  Future<AccountPrefs> resetPrefs();
  Future<AccountPrefs> join(GuestTaste guest);
  Future<Set<String>> followed();
  Future<void> follow(String shopId, {required bool on});
  Future<Set<String>> saved();
  Future<void> save(String productId, {required bool on});
  Future<List<CartLine>> cart();
  Future<void> setCart(List<CartLine> lines);
}

class FeedRequest {
  const FeedRequest({required this.seen, required this.seed, this.query = '', this.start, this.guest});
  final List<String> seen;
  final int seed;
  final String query;
  final String? start;

  /// Only for guests; signed-in taste is on the server.
  final GuestTaste? guest;
}

/// What Reels keeps on the phone. Everything but the "asked for interests" mark is erased on sign-out.
abstract interface class ReelsDeviceStore {
  Future<GuestTaste> taste();
  Future<void> setTaste(GuestTaste taste);
  Future<List<String>> seen();
  Future<void> setSeen(List<String> ids);
  Future<List<CartLine>> cart();
  Future<void> setCart(List<CartLine> lines);
  Future<bool> onboarded();
  Future<void> setOnboarded({required bool done});
  Future<void> erase();
}
