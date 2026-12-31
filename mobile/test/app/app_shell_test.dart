// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:kinan_shop/routing/app_shell.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart' show Banner, Widget, Key;
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/config/app_config.dart';
import 'package:kinan_shop/core/di/providers.dart';
import 'package:kinan_shop/core/money/money.dart';
import 'package:kinan_shop/core/storage/token_store.dart';
import 'package:kinan_shop/core/ui/kinan_ui.dart';
import 'package:kinan_shop/core/ui/shell_tab.dart' show cartCountProvider;
import 'package:kinan_shop/features/auth/auth_module.dart';
import 'package:kinan_shop/features/cart_checkout/cart_module.dart';
import 'package:kinan_shop/features/cart_checkout/data/local_cart_store.dart';
import 'package:kinan_shop/features/catalog/catalog_module.dart';
import 'package:kinan_shop/features/catalog/domain/product.dart';

import '../support/test_app.dart';

/// Offline catalogue: the shell's first frame must not depend on the network.
class _EmptyCatalog implements CatalogRepository {
  @override
  Future<CatalogPage> browse(CatalogQuery query) async => const CatalogPage(items: [], total: 0);
  @override
  Future<ProductDetail> product(String id, {String? country}) => throw UnimplementedError();
  @override
  Future<FxRates> fxRates() async => const FxRates(base: 'USD', rates: {});
  @override
  Future<List<ProductCard>> many(List<String> ids, {String? country}) async => const [];
  @override
  Future<List<ProductCard>> together(String id, {String? country}) async => [];
  @override
  Future<List<ProductCard>> similar(String id, {String? country}) async => const [];
  @override
  Future<List<ProductQuestion>> questions(String id) async => const [];
  @override
  Future<void> askQuestion(String id, String question) async {}
  @override
  Future<ProductReviews> reviews(String id) async => const ProductReviews();
  @override
  Future<DeliveryWindow?> delivery(String id, {required String country}) async => null;
  @override
  Future<StoreConfig> storeConfig() async => const StoreConfig();
  @override
  Future<List<Category>> categories({String? country}) async => const [];
  @override
  Future<List<ShopSummary>> shops({String? query}) async => const [];
  @override
  Future<ShopDetail> shop(String id) => throw UnimplementedError();
  @override
  Future<void> confirmCountry(String code, {required bool signedIn}) async {}
  @override
  Future<ShippingQuote?> quote({required String listingId, required String variantId, required int qty, required String country}) async =>
      null;
  @override
  Future<List<SavedItem>> savedItems() async => const [];
  @override
  Future<bool> isSaved(String listingId) async => false;
  @override
  Future<void> setSaved(String listingId, {required bool saved}) async {}
}

void main() {
  Widget app(String flavor, String url, {Stream<bool>? offline, int? cartCount}) => ProviderScope(
    overrides: [
      if (cartCount != null) cartCountProvider.overrideWithValue(cartCount),
      if (offline != null) offlineProvider.overrideWith((ref) => offline),
      appConfigProvider.overrideWithValue(AppConfig.parse(flavor: flavor, apiBaseUrl: url)),
      tokenStoreProvider.overrideWithValue(InMemoryTokenStore()),
      catalogRepositoryProvider.overrideWithValue(_EmptyCatalog()),
      localCartStoreProvider.overrideWithValue(InMemoryLocalCartStore()),
      appleSignInServiceProvider.overrideWithValue(FakeApple(available: false)),
      googleSignInServiceProvider.overrideWithValue(FakeGoogle()),
    ],
    child: const KinanApp(),
  );

  testWidgets('opens without sign-in (guest browsing); non-prod builds carry a flavor banner', (tester) async {
    await tester.pumpWidget(app('dev', 'http://10.0.2.2:3000'));
    await tester.pumpAndSettle();
    expect(find.byType(KBrand), findsOneWidget);
    expect(find.byWidgetPredicate((w) => w is Banner && w.message == 'DEV'), findsOneWidget);
    await tester.pumpWidget(app('prod', 'https://kinan.shop'));
    await tester.pumpAndSettle();
    expect(find.byType(Banner), findsNothing);
  });

  testWidgets('the cart badge is a small pill on the cart icon, not a bar across the tab', (tester) async {
    await tester.pumpWidget(app('prod', 'https://kinan.shop', cartCount: 1));
    await tester.pumpAndSettle();
    final badge = find.descendant(of: find.byKey(const Key('tab.cart')), matching: find.byType(KBadge));
    expect(badge, findsOneWidget);
    expect(tester.getSize(badge).height, 18);
    expect(tester.getSize(badge).width, lessThan(26), reason: 'hugs one digit (test font), never the tab width');
    final tab = tester.getRect(find.byKey(const Key('tab.cart')));
    expect(tester.getRect(badge).center.dx, greaterThan(tab.center.dx), reason: 'top end of the icon');
  });

  testWidgets('a misbuilt binary shows the configuration error instead of starting', (tester) async {
    await tester.pumpWidget(const MisconfiguredApp(message: 'API_BASE_URL is empty for staging'));
    expect(find.textContaining('API_BASE_URL is empty'), findsOneWidget);
  });

  testWidgets('offline changes preserve navigation and cart restoration', (tester) async {
    final network = StreamController<bool>.broadcast();
    addTearDown(network.close);
    await tester.pumpWidget(app('dev', 'http://10.0.2.2:3000', offline: network.stream));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('tab.cart')));
    await tester.pumpAndSettle();
    network.add(true);
    await tester.pumpAndSettle();
    expect(find.text("You're offline"), findsOneWidget);
    expect(find.byKey(const Key('cart.empty')), findsOneWidget);
    network.add(false);
    await tester.pumpAndSettle();
    expect(find.text("You're offline"), findsNothing);
    await tester.restartAndRestore();
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('cart.empty')), findsOneWidget);
  });
}
