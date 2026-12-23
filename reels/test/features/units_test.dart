// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_reels/core/reels_format.dart';
import 'package:kinan_reels/features/feed/data/reels_device_store.dart';
import 'package:kinan_reels/features/feed/domain/taste.dart';
import 'package:kinan_reels/routing/reels_root.dart';

void main() {
  final now = DateTime.utc(2026, 12, 23);

  test('counts and tags read like on the website', () {
    expect([0, 999, 1000, 1200, 14900, 150000, 1000000, 1250000].map(countText), ['0', '999', '1K', '1.2K', '14.9K', '150K', '1M', '1.2M']);
    expect(hashTag('Home & garden'), '#Home_&_garden');
  });

  test('taste: weights add up, halve every 14 days and stay within -60..120', () {
    var taste = const GuestTaste().after(ReelEvent.addToCart, productId: 'p1', category: 'home', now: now);
    expect(taste.categories['home']!.$1, 6);
    taste = taste.after(ReelEvent.like, productId: 'p1', category: 'home', now: now.add(const Duration(days: 14)));
    expect(taste.categories['home']!.$1, 6); // 6 → 3, plus 3
    for (var i = 0; i < 40; i++) {
      taste = taste.after(ReelEvent.addToCart, productId: 'p1', category: 'home', now: now.add(const Duration(days: 14)));
    }
    expect(taste.categories['home']!.$1, 120);
    expect(const GuestTaste(personalized: false).after(ReelEvent.like, productId: 'p1', category: 'home', now: now).categories, isEmpty);
  });

  test('like and unlike keep one entry; the lists stop at 300', () {
    var taste = const GuestTaste();
    for (var i = 0; i < 310; i++) {
      taste = taste.after(ReelEvent.like, productId: 'p$i', now: now);
    }
    expect(taste.liked, hasLength(300));
    taste = taste.after(ReelEvent.like, productId: 'p309', now: now);
    expect(taste.liked.where((x) => x == 'p309'), hasLength(1));
    expect(taste.after(ReelEvent.unlike, productId: 'p309', now: now).liked, isNot(contains('p309')));
  });

  test('what goes with a feed request stays under the 6000 characters the server reads', () {
    var taste = GuestTaste(interests: [for (var i = 0; i < 12; i++) 'category_number_$i']);
    for (var i = 0; i < 400; i++) {
      final id = 'lst_${'$i'.padLeft(16, '0')}';
      taste = taste
          .after(ReelEvent.like, productId: id, category: 'category_number_${i % 20}', now: now)
          .after(ReelEvent.notInterested, productId: id, now: now);
    }
    expect(jsonEncode(taste.toJson()).length, greaterThan(6000));
    final sent = taste.toFeedJson();
    expect(jsonEncode(sent).length, lessThan(6000));
    expect(sent, isNot(contains('liked')));
    expect((sent['not_interested'] as List).last, 'lst_0000000000000399');
  });

  test('cart: the same variant is one line, at most 999, and the shop link carries the last 30 lines', () {
    CartLine line(String id, [int qty = 1]) => CartLine(listingId: id, skuId: 's$id', qty: qty, title: id);
    final cart = [line('a', 998), line('b')].fold(<CartLine>[], CartLine.merge);
    expect(CartLine.merge(cart, line('a', 5)).map((l) => l.qty), [999, 1]);
    expect(CartLine.shopLink(cart), '/shop#/add/a~sa,b~sb');
    expect(CartLine.shopLink(const []), '/shop#/cart');
    expect(CartLine.shopLink([for (var i = 0; i < 40; i++) line('p$i')]).split(','), hasLength(30));
  });

  test('the phone keeps the taste, history and cart, survives damaged data, and erases all of it', () async {
    final prefs = MemoryPreferencesStore();
    final store = PreferencesReelsStore(prefs);
    await store.setTaste(const GuestTaste(interests: ['home'], liked: ['p1']));
    await store.setSeen(['p1', 'p2']);
    await store.setCart(const [CartLine(listingId: 'p1', skuId: 's1', qty: 2, title: 'Mug')]);
    await store.setOnboarded(done: true);
    expect((await store.taste()).liked, ['p1']);
    expect((await store.cart()).single.qty, 2);
    await store.erase();
    expect(prefs.values.keys, ['kinan_reels_onboarded']);
    prefs.values.addAll({'kinan_reels_sig': '{oops', 'kinan_cart': '{"a":1}', 'kinan_reels_seen': '7'});
    expect((await store.taste()).isEmpty, isTrue);
    expect(await store.cart(), isEmpty);
    expect(await store.seen(), isEmpty);
  });

  test('only reel links of this site open a reel', () {
    final site = Uri.parse('https://kinan.shop/');
    String? id(String link) => reelFromLink(Uri.parse(link), site);
    expect(id('https://kinan.shop/reels?r=p1_abc'), 'p1_abc');
    expect(id('kinanreels://reel?r=r_p1_abc'), 'p1_abc');
    expect(id('https://evil.example/reels?r=p1_abc'), isNull);
    expect(id('https://kinan.shop/shop?r=p1_abc'), isNull);
    expect(id('kinanreels://signin?code=x'), isNull);
    expect(id('https://kinan.shop/reels?r=../../x'), isNull);
  });
}
