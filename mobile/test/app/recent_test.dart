// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../support/test_app.dart';
import '../support/fake_http.dart';

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/preferences/app_preferences.dart';
import 'package:kinan_shop/features/catalog/catalog_module.dart';
import 'package:kinan_shop/core/di/providers.dart';

void main() {
  test('six recent searches, sign-out erasure and currency after restart', () async {
    final app = TestApp((_, _) => json(200, {}));
    addTearDown(app.dispose);
    final c = app.container;
    final store = c.read(preferencesStoreProvider);
    final recent = c.read(recentSearchProvider.notifier);
    for (final q in ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'c']) {
      recent.add(q);
    }
    await recent.pending;
    expect(c.read(recentSearchProvider), ['c', 'g', 'f', 'e', 'd', 'b']);
    c.read(chosenCurrencyProvider.notifier).choose('GBP');
    final saved = await SavedPreferences.load(store);
    expect(saved.currency, 'GBP');
    expect(saved.recent, isNotNull);
    c.read(aiConsentProvider.notifier).agree();
    await c.read(localDataErasersProvider).singleWhere((e) => e.name == 'aiConsent').erase();
    expect(c.read(aiConsentProvider), isFalse, reason: 'the next person is asked again');
    await c.read(localDataErasersProvider).singleWhere((e) => e.name == 'recentSearches').erase();
    expect(c.read(recentSearchProvider), isEmpty);
    expect((await SavedPreferences.load(store)).recent, isNull);
  });
}
