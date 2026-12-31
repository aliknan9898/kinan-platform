// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'data/assistant_repository_impl.dart';
import 'data/photo_search.dart';
import 'domain/assistant.dart';
import 'domain/photo_search.dart';

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/di/providers.dart';
import '../../core/money/money.dart';
import '../../core/preferences/app_preferences.dart';
import 'data/catalog_repository_impl.dart';
import 'domain/product.dart';

export 'presentation/catalog_routes.dart' show CatalogRoutes;
export 'presentation/catalog_screens.dart' show StorePage, ShopScreen, CollectionScreen, DealsScreen;
export 'presentation/home_screen.dart' show HomeScreen;
export 'presentation/categories_screen.dart' show CategoriesScreen;
export 'presentation/assistant_screen.dart' show AssistantScreen;
export 'presentation/store_top_bar.dart' show StoreTopBar, showCountrySelector, chooseDeliveryCountryProvider;

/// Public providers of the catalogue feature.
final catalogRepositoryProvider = Provider<CatalogRepository>(
  (ref) => CatalogRepositoryImpl(ref.watch(kinanApiClientProvider), origin: ref.watch(catalogOriginProvider)),
);

/// The site the API belongs to (`https://kinan.shop/`): relative image paths and outside links resolve against it.
final catalogOriginProvider = Provider<Uri>((ref) => ref.watch(appConfigProvider).apiBaseUri.resolve('/'));

/// Display rates, fetched once per app session (refresh with `ref.invalidate`).
final fxRatesProvider = FutureProvider<FxRates>((ref) => ref.watch(catalogRepositoryProvider).fxRates());

/// Departments, deals and campaign for the home page (`config/public`).
final storeConfigProvider = FutureProvider<StoreConfig>((ref) => ref.watch(catalogRepositoryProvider).storeConfig());

/// The delivery country the customer chose (prices, availability, delivery estimates), or null before they choose:
/// then prices are product prices without shipping, exactly like the website.
final deviceCountryProvider = Provider<String?>((ref) => ref.watch(deliveryCountryProvider));

/// The display currency the customer picked (EUR / GBP / USD), or null to follow the delivery country.
final chosenCurrencyProvider = NotifierProvider<ChosenCurrency, String?>(ChosenCurrency.new);

class ChosenCurrency extends Notifier<String?> {
  @override
  String? build() {
    final v = ref.read(savedPreferencesProvider).currency;
    return Money.supported.contains(v) ? v : null;
  }

  void choose(String? currency) {
    state = currency == null || !Money.supported.contains(currency) ? null : currency;
    unawaited(ref.read(preferencesStoreProvider).write('kinan_currency', state).catchError((Object _) {}));
  }
}

/// How prices are shown: the website's FX formula over the sale currency. Falls back to the sale currency when the
/// rates cannot be loaded, so the catalogue never fails because of FX.
final displayPricesProvider = FutureProvider.autoDispose<DisplayPrices>((ref) async {
  final country = ref.watch(deviceCountryProvider);
  final chosen = ref.watch(chosenCurrencyProvider);
  FxRates rates;
  try {
    rates = await ref.watch(fxRatesProvider.future);
  } catch (_) {
    rates = const FxRates(base: 'USD', rates: {});
  }
  return DisplayPrices.forCountry(rates, country, chosen: chosen);
});

/// Categories with at least one product deliverable to the chosen country (the chips under the search).
final categoriesProvider = FutureProvider.autoDispose<List<Category>>(
  (ref) async =>
      (await ref.watch(catalogRepositoryProvider).categories(country: ref.watch(deviceCountryProvider))).where((c) => c.count > 0).toList(),
);

/// All shops (`#/shops`), or the shops whose name matches a search.
final shopsProvider = FutureProvider.autoDispose.family<List<ShopSummary>, String>(
  (ref, q) => ref.watch(catalogRepositoryProvider).shops(query: q.trim().isEmpty ? null : q),
);

final shopProvider = FutureProvider.autoDispose.family<ShopDetail, String>((ref, id) => ref.watch(catalogRepositoryProvider).shop(id));

final productDetailProvider = FutureProvider.autoDispose.family<ProductDetail, String>(
  (ref, id) => ref.watch(catalogRepositoryProvider).product(id, country: ref.watch(deviceCountryProvider)),
);

final similarProductsProvider = FutureProvider.autoDispose.family<List<ProductCard>, String>(
  (ref, id) => ref.watch(catalogRepositoryProvider).similar(id, country: ref.watch(deviceCountryProvider)),
);

final productReviewsProvider = FutureProvider.autoDispose.family<ProductReviews, String>(
  (ref, id) => ref.watch(catalogRepositoryProvider).reviews(id),
);

final productQuestionsProvider = FutureProvider.autoDispose.family<List<ProductQuestion>, String>(
  (ref, id) => ref.watch(catalogRepositoryProvider).questions(id),
);

/// Delivery window of a product to the chosen country; null before a country is chosen.
final deliveryEstimateProvider = FutureProvider.autoDispose.family<DeliveryWindow?, String>((ref, id) async {
  final country = ref.watch(deviceCountryProvider);
  if (country == null) return null;
  return ref.watch(catalogRepositoryProvider).delivery(id, country: country);
});

/// Today's deals (`#/deals`): the products of `config/public` → `deals.ids`, in that order.
final dealsProductsProvider = FutureProvider.autoDispose<List<ProductCard>>((ref) async {
  final cfg = await ref.watch(storeConfigProvider.future);
  final ids = cfg.deals?.ids ?? const <String>[];
  return ref.watch(catalogRepositoryProvider).many(ids, country: ref.watch(deviceCountryProvider));
});

/// One page of the catalogue for a search text ('' = newest). Kept for simple lists (search suggestions).
final catalogPageProvider = FutureProvider.autoDispose.family<CatalogPage, String>(
  (ref, query) => ref.watch(catalogRepositoryProvider).browse(CatalogQuery(text: query, country: ref.watch(deviceCountryProvider))),
);

/// A product list that grows as the customer scrolls (pages of 24, like the website's endless scroll).
class CatalogFeedState {
  const CatalogFeedState({this.items = const [], this.total, this.loading = false, this.error});
  final List<ProductCard> items;

  /// Null until the first page arrived.
  final int? total;
  final bool loading;
  final Object? error;
  bool get hasMore => total == null || items.length < total!;
  bool get firstLoad => total == null && error == null;

  CatalogFeedState copyWith({List<ProductCard>? items, int? total, bool? loading, Object? error, bool clearError = false}) =>
      CatalogFeedState(
        items: items ?? this.items,
        total: total ?? this.total,
        loading: loading ?? this.loading,
        error: clearError ? null : (error ?? this.error),
      );
}

/// Filters of a feed without the country: the feed adds the chosen delivery country itself and restarts when it changes.
final catalogFeedProvider = NotifierProvider.autoDispose.family<CatalogFeed, CatalogFeedState, CatalogQuery>(CatalogFeed.new);

class CatalogFeed extends Notifier<CatalogFeedState> {
  CatalogFeed(this.filters);
  final CatalogQuery filters;
  int _generation = 0;
  bool _busy = false;

  @override
  CatalogFeedState build() {
    ref.watch(deviceCountryProvider);
    _generation++;
    _busy = false;
    scheduleMicrotask(loadMore);
    return const CatalogFeedState(loading: true);
  }

  CatalogQuery _query(int offset) => CatalogQuery(
    text: filters.text,
    category: filters.category,
    collection: filters.collection,
    group: filters.group,
    shopId: filters.shopId,
    sort: filters.sort,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    country: ref.read(deviceCountryProvider),
    offset: offset,
    limit: filters.limit,
  );

  /// Next page; ignored while one is loading or when everything is shown.
  Future<void> loadMore() async {
    if (!ref.mounted) return;
    final s = state;
    if (_busy || !s.hasMore) return;
    _busy = true;
    final gen = _generation;
    state = s.copyWith(loading: true, clearError: true);
    try {
      final page = await ref.read(catalogRepositoryProvider).browse(_query(s.items.length));
      if (!ref.mounted || gen != _generation) return;
      final seen = {for (final p in state.items) p.id};
      state = CatalogFeedState(items: [...state.items, ...page.items.where((p) => seen.add(p.id))], total: page.total, loading: false);
    } catch (e) {
      if (!ref.mounted || gen != _generation) return;
      state = state.copyWith(loading: false, error: e);
    } finally {
      if (gen == _generation) _busy = false;
    }
  }

  /// Pull to refresh: from the first page again.
  Future<void> refresh() async {
    _generation++;
    _busy = false;
    state = const CatalogFeedState(loading: true);
    await loadMore();
  }
}

/// The signed-in customer's saved products (`#/saved`).
final savedItemsProvider = FutureProvider.autoDispose<List<SavedItem>>((ref) => ref.watch(catalogRepositoryProvider).savedItems());
final photoSearchProvider = Provider<PhotoRepository>((ref) => PhotoSearch(ref.watch(kinanApiClientProvider)));

final togetherProvider = FutureProvider.autoDispose.family<List<ProductCard>, String>(
  (ref, id) => ref.watch(catalogRepositoryProvider).together(id, country: ref.watch(deviceCountryProvider)),
);

/// KINAN's AI shopping assistant (ChatGPT or another AI, chosen and keyed on the server only).
final assistantRepositoryProvider = Provider<AssistantRepository>((ref) {
  final api = ref.watch(kinanApiClientProvider);
  return AssistantRepositoryImpl(api, CatalogRepositoryImpl(api, origin: ref.watch(catalogOriginProvider)).card);
});

/// The assistant conversation: lives while the assistant screen is open.
class AssistantState {
  const AssistantState({this.turns = const [], this.busy = false, this.error});
  final List<AssistantTurn> turns;
  final bool busy;

  /// The last failed request (shown under the conversation, with a retry).
  final Object? error;
}

final assistantControllerProvider = NotifierProvider.autoDispose<AssistantController, AssistantState>(AssistantController.new);

class AssistantController extends Notifier<AssistantState> {
  @override
  AssistantState build() => const AssistantState();

  /// Sends the shopper's message; blank text or a request already running does nothing.
  Future<void> send(String text, {required String lang}) async {
    final message = text.trim();
    if (message.isEmpty || state.busy) return;
    state = AssistantState(turns: [...state.turns, AssistantTurn.user(message)], busy: true);
    await _ask(lang);
  }

  /// Asks again after an error, with the same conversation.
  Future<void> retry({required String lang}) async {
    if (state.busy || state.turns.isEmpty || !state.turns.last.fromShopper) return;
    state = AssistantState(turns: state.turns, busy: true);
    await _ask(lang);
  }

  Future<void> _ask(String lang) async {
    final turns = state.turns;
    String currency;
    try {
      currency = (await ref.read(displayPricesProvider.future)).currency;
    } catch (_) {
      currency = 'EUR';
    }
    try {
      final answer = await ref.read(assistantRepositoryProvider).ask(turns, currency: currency, lang: lang);
      if (!ref.mounted) return;
      state = AssistantState(
        turns: [
          ...turns,
          AssistantTurn.assistant(answer.reply, products: answer.products),
        ],
      );
    } catch (e) {
      if (!ref.mounted) return;
      state = AssistantState(turns: turns, error: e);
    }
  }
}
