// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart' show WidgetsBinding;

import '../../core/di/providers.dart';
import '../../core/money/money.dart';
import 'data/catalog_repository_impl.dart';
import 'domain/product.dart';

/// Public providers of the catalogue feature.
final catalogRepositoryProvider = Provider<CatalogRepository>((ref) => CatalogRepositoryImpl(ref.watch(kinanApiClientProvider)));

/// Display rates, fetched once per app session (refresh with `ref.invalidate`).
final fxRatesProvider = FutureProvider<FxRates>((ref) => ref.watch(catalogRepositoryProvider).fxRates());

/// The delivery country this phone suggests (device region), used for prices, availability and delivery estimates.
final deviceCountryProvider = Provider<String?>((ref) {
  final c = WidgetsBinding.instance.platformDispatcher.locale.countryCode;
  return c == null || c.length != 2 ? null : c.toUpperCase();
});

/// The display currency the customer picked (EUR / GBP / USD), or null to follow the delivery country.
final chosenCurrencyProvider = NotifierProvider<ChosenCurrency, String?>(ChosenCurrency.new);

class ChosenCurrency extends Notifier<String?> {
  @override
  String? build() => null;

  void choose(String? currency) => state = currency == null || !Money.supported.contains(currency) ? null : currency;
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

/// One page of the catalogue for a search text ('' = featured / newest).
final catalogPageProvider = FutureProvider.autoDispose.family<CatalogPage, String>(
  (ref, query) => ref.watch(catalogRepositoryProvider).browse(query: query, country: ref.watch(deviceCountryProvider)),
);

final productDetailProvider = FutureProvider.autoDispose.family<ProductDetail, String>(
  (ref, id) => ref.watch(catalogRepositoryProvider).product(id, country: ref.watch(deviceCountryProvider)),
);
