// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_reels/features/feed/feed_module.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/reels_test_app.dart';

List<Object?> events(ReelsTestApp app) => [
  for (final c in app.adapter.to('/api/reels/events'))
    for (final e in (c.data! as Map)['events'] as List) '${(e as Map)['type']}:${e['listing_id']}',
];

String textOf(WidgetTester t, String key) => t.widget<Text>(find.byKey(Key(key))).data!;

void main() {
  testWidgets('a reel shows the product; the next one is a swipe away', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false);
    await app.pump(t);
    expect(find.text('Product p1'), findsOneWidget);
    expect(find.text('Test Shop'), findsOneWidget);
    expect(find.text('#Home_&_garden'), findsOneWidget);
    expect(find.text('14.9K'), findsOneWidget);
    expect(textOf(t, 'reel.price.p1'), r'$12.50');
    expect(find.text(r'$20.00'), findsOneWidget);
    await swipeUp(t);
    expect(find.text('Product p2'), findsOneWidget);
    expect(jsonDecode(app.preferences.values['kinan_reels_seen']!), ['p1', 'p2']);
  });

  testWidgets('prices follow the delivery country; Arabic shows Arabic titles, the price card right to left', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false, language: 'ar', country: 'MT');
    await app.pump(t);
    expect(textOf(t, 'reel.price.p1'), contains('6.25'));
    expect(textOf(t, 'reel.price.p1'), contains('€'));
    expect(find.text('منتج p1'), findsOneWidget);
    // The side icons stay on the right in both languages, like on the website.
    expect(t.getCenter(find.byKey(const Key('reel.like.p1'))).dx, greaterThan(300));
    expect(t.getCenter(find.byKey(const Key('reel.buy.p1'))).dx, lessThan(t.getCenter(find.byKey(const Key('reel.price.p1'))).dx));
    expect(app.adapter.to('/api/reels/feed').first.headers['X-Kinan-Country'], 'MT');
  });

  testWidgets('photos advance by themselves; a finished reel and a fast skip are reported', (t) async {
    final app = ReelsTestApp(ReelsServer().call);
    await app.pump(t);
    await settle(t, 6000); // two photos, 2.8 s each
    await swipeUp(t);
    await swipeUp(t);
    await settle(t, 5200);
    expect(events(app), containsAll(['watch_complete:p1']));
    expect(events(app), isNot(contains('fast_skip:p1')));
  });

  testWidgets('reduced motion: the photos still advance', (t) async {
    t.platformDispatcher.accessibilityFeaturesTestValue = const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(t.platformDispatcher.clearAccessibilityFeaturesTestValue);
    final app = ReelsTestApp(ReelsServer().call);
    await app.pump(t);
    expect(events(app), isEmpty);
    await settle(t, 11500);
    expect(events(app), ['watch_complete:p1']);
  });

  testWidgets('one tap pauses, two taps like once', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false);
    await app.pump(t);
    await t.tapAt(const Offset(150, 300));
    await settle(t);
    expect(find.text('Paused'), findsOneWidget);
    for (var i = 0; i < 2; i++) {
      await t.tapAt(const Offset(150, 300));
      await t.pump(const Duration(milliseconds: 60));
      await t.tapAt(const Offset(150, 300));
      await settle(t, 1200);
    }
    expect((jsonDecode(app.preferences.values['kinan_reels_sig']!) as Map)['liked'], ['p1']);
  });

  testWidgets('a reel can be reported without an account; it stays in the feed', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false);
    await app.pump(t);
    expect(find.bySemanticsLabel('Report'), findsOneWidget);
    await tapKey(t, 'reel.report.p1');
    await tapKey(t, 'report.sexual');
    await t.ensureVisible(find.byKey(const Key('report.send')));
    await tapKey(t, 'report.send');
    expect(app.adapter.to('/api/reports').single.data, {'kind': 'reel', 'id': 'p1', 'reason': 'sexual'});
    expect(find.text('Thank you. Our team will check it.'), findsOneWidget);
    expect(find.text('Product p1'), findsOneWidget);
  });

  testWidgets('not interested removes the reel and can be undone', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false);
    await app.pump(t);
    await tapKey(t, 'reel.nope.p1');
    expect(find.text('Product p1'), findsNothing);
    expect(find.text('Product p2'), findsOneWidget);
    await t.tap(find.text('Undo'));
    await settle(t);
    expect(find.text('Product p1'), findsOneWidget);
  });

  testWidgets('one variant: the cart button adds it at once; Buy hands the guest cart to the shop', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false);
    await app.pump(t);
    await tapKey(t, 'reel.add.p1');
    expect(find.text('Added to your cart'), findsOneWidget);
    expect((jsonDecode(app.preferences.values['kinan_cart']!) as List).single, containsPair('mp_sku_id', 'sku_p1'));
    await swipeUp(t);
    await tapKey(t, 'reel.buy.p2');
    expect(app.opened.single, '/shop#/add/p1~sku_p1,p2~sku_p2');
    expect(app.preferences.values, isNot(contains('kinan_cart')));
  });

  testWidgets('options: starts on what is in stock, sold-out choices are off, the quantity stops at the stock', (t) async {
    final server = ReelsServer()..reels = [reelWithOptions('p1')];
    final app = ReelsTestApp(server.call);
    await app.pump(t);
    await tapKey(t, 'reel.add.p1');
    expect(textOf(t, 'buy.price'), r'$11.00');
    for (var i = 0; i < 3; i++) {
      await tapKey(t, 'buy.more');
    }
    expect(textOf(t, 'buy.qty'), '2');
    await tapKey(t, 'buy.option.1.S');
    expect(textOf(t, 'buy.note'), 'Sold out');
    await tapKey(t, 'buy.option.0.Blue');
    expect(textOf(t, 'buy.price'), r'$12.00');
    await tapKey(t, 'buy.add');
    expect(server.cart.single, {'listing_id': 'p1', 'mp_sku_id': 'blue_s', 'qty': 1, 'title': 'Product p1'});
  });

  testWidgets('a cart the server refuses is not shown as added', (t) async {
    final app = ReelsTestApp((ReelsServer()..failWrites = true).call);
    await app.pump(t);
    await tapKey(t, 'reel.add.p1');
    expect(find.text('Added to your cart'), findsNothing);
    expect(find.text('Product not available'), findsOneWidget);
  });

  testWidgets('following and saving: guests are asked to sign in, customers get them on the account', (t) async {
    final guest = ReelsTestApp(ReelsServer().call, signedIn: false);
    await guest.pump(t);
    await tapKey(t, 'reel.save.p1');
    expect(find.text('Sign in to save products'), findsOneWidget);
    expect(guest.adapter.calls.where((c) => c.path.startsWith('/api/buyer/')), isEmpty);
    await t.pumpWidget(const SizedBox());
    final app = ReelsTestApp(ReelsServer().call);
    await app.pump(t);
    await tapKey(t, 'reel.save.p1');
    await tapKey(t, 'reel.follow.p1');
    expect(app.adapter.to('/api/buyer/wishlist/p1').single.method, 'POST');
    expect(app.adapter.to('/api/buyer/follows/shop_1').single.method, 'POST');
    expect(find.text('8'), findsOneWidget); // saves 7 → 8
  });

  testWidgets('sharing sends the reel link; that link opens the same reel first', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false);
    await app.pump(t);
    await tapKey(t, 'reel.share.p1');
    expect(app.shared.single.toString(), 'https://kinan.shop/reels?r=p1');
    app.links.add(Uri.parse('kinanreels://reel?r=prd_3'));
    await settle(t);
    expect(app.adapter.to('/api/reels/feed').map((c) => c.query['start']).nonNulls, ['prd_3']);
  });

  testWidgets('search: words, no result, clear', (t) async {
    final server = ReelsServer();
    server.feed = (q) => q['q'] == 'mug'
        ? {'enabled': true, 'items': <Object>[], 'more': false, 'cycled': false}
        : {'enabled': true, 'items': server.reels, 'more': false, 'cycled': false};
    final app = ReelsTestApp(server.call, signedIn: false);
    await app.pump(t);
    await tapKey(t, 'top.search');
    await t.enterText(find.byKey(const Key('search.words')), ' mug ');
    await tapKey(t, 'search.go');
    expect(app.adapter.to('/api/reels/feed').last.query['q'], 'mug');
    expect(app.adapter.to('/api/reels/feed').last.query['seen'], isEmpty);
    expect(find.text('No reels match “mug”'), findsOneWidget);
    await tapKey(t, 'top.clear');
    expect(find.text('Product p1'), findsOneWidget);
  });

  testWidgets('a feed that starts again starts at its first reel, wherever the viewer was', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false);
    await app.pump(t);
    await swipeUp(t);
    await swipeUp(t);
    expect(find.byKey(const Key('reel.stage.p3')), findsOneWidget);
    await tapKey(t, 'top.search');
    await t.enterText(find.byKey(const Key('search.words')), 'product');
    await tapKey(t, 'search.go');
    expect(find.byKey(const Key('reel.stage.p1')), findsOneWidget);
    expect(find.byKey(const Key('reel.stage.p3')), findsNothing);
  });

  testWidgets('no connection: says so, and Try again brings everything', (t) async {
    final server = ReelsServer()..down = true;
    final app = ReelsTestApp(server.call);
    await app.pump(t);
    await settle(t, 3000);
    expect(find.text('Reels could not load. Check your connection.'), findsOneWidget);
    expect(await app.tokens.read(), isNotNull); // still signed in
    server.down = false;
    await tapKey(t, 'feed.retry');
    await settle(t);
    expect(find.text('Product p1'), findsOneWidget);
    expect(find.text('#Home_&_garden'), findsOneWidget);
    await tapKey(t, 'top.settings');
    expect(find.text('Signed in as Lina Buyer'), findsOneWidget);
  });

  testWidgets('switched off by the owner, and nothing to show', (t) async {
    final app = ReelsTestApp((ReelsServer()..enabled = false).call, signedIn: false);
    await app.pump(t);
    expect(find.text('Reels are paused'), findsOneWidget);
    await t.pumpWidget(const SizedBox());
    final none = ReelsTestApp((ReelsServer()..reels = []).call, signedIn: false);
    await none.pump(t);
    expect(find.text('No reels right now'), findsOneWidget);
  });

  testWidgets('first start asks for interests once; only categories with reels are offered', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false, onboarded: false);
    await app.pump(t);
    expect(find.text('What do you like?'), findsOneWidget);
    expect(find.text('Nothing here'), findsNothing);
    await tapKey(t, 'interest.toys');
    expect(textOf(t, 'interests.count'), '1 selected');
    await tapKey(t, 'interests.save');
    final sig = jsonDecode(app.adapter.to('/api/reels/feed').last.query['sig']!) as Map;
    expect(sig['interests'], ['toys']);
    expect(app.preferences.values['kinan_reels_onboarded'], 'true');
  });

  testWidgets('settings: personal feed off, country, language and theme apply at once', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false);
    await app.pump(t, size: const Size(400, 1800));
    await tapKey(t, 'top.settings');
    await tapKey(t, 'settings.personal');
    expect((jsonDecode(app.adapter.to('/api/reels/feed').last.query['sig']!) as Map)['personalized'], isFalse);
    await t.tap(find.text('العربية'));
    await settle(t);
    expect(find.text('إعدادات Reels'), findsOneWidget);
    await t.tap(find.text('داكن'));
    await settle(t);
    expect(Theme.of(t.element(find.text('إعدادات Reels'))).brightness, Brightness.dark);
  });

  testWidgets('reset clears interests, likes and history after a confirmation', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false);
    await app.pump(t);
    await tapKey(t, 'reel.like.p1');
    await tapKey(t, 'top.settings');
    await t.ensureVisible(find.byKey(const Key('settings.reset')));
    await tapKey(t, 'settings.reset');
    await tapKey(t, 'reset.yes');
    expect(find.text('Your feed was reset'), findsOneWidget);
    expect(app.container.read(viewerProvider).value!.liked, isEmpty);
    expect(app.preferences.values, isNot(contains('kinan_reels_sig')));
  });

  for (final (size, scale) in [
    (const Size(320, 568), 1.0),
    (const Size(360, 740), 1.6),
    (const Size(1024, 768), 1.0),
    (const Size(800, 1280), 1.0),
  ]) {
    testWidgets('no overflow at ${size.width.toInt()}×${size.height.toInt()}, text ×$scale, Arabic, every template', (t) async {
      t.platformDispatcher.textScaleFactorTestValue = scale;
      addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
      final server = ReelsServer()
        ..reels = [
          reel('p1', template: 'discount_drop'),
          {...reelWithOptions('p2'), 'template': 'quick_specs'},
          reel('p3', template: 'detail_zoom'),
        ];
      final app = ReelsTestApp(server.call, signedIn: false, language: 'ar');
      await app.pump(t, size: size);
      expect(find.text('−38%'), findsOneWidget);
      await swipeUp(t);
      await tapKey(t, 'reel.buy.p2');
      expect(find.byKey(const Key('buy.now')), findsOneWidget);
      await tapKey(t, 'sheet.close');
      await tapKey(t, 'top.settings');
      expect(t.takeException(), isNull);
    });
  }
}
