// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/ui/language_picker.dart';
import 'package:kinan_core/l10n/european_text.dart';
import 'package:kinan_seller/l10n/seller_localizations.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  test('the phone language: the first one Kinan has, otherwise English', () {
    expect(phoneLanguage(const [Locale('fr', 'CA'), Locale('ar')]), 'fr');
    expect(phoneLanguage(const [Locale('ja'), Locale('it')]), 'it');
    expect(phoneLanguage(const [Locale('ja')]), 'en');
    expect(phoneLanguage(const []), 'en');
  });

  test('every language of the settings has its texts', () {
    for (final code in appLanguages.keys) {
      expect(SellerLocalizations.supportedLocales, contains(Locale(code)));
      expect(lookupSellerLocalizations(Locale(code)).language, isNotEmpty);
    }
    expect(europeanText('Order not found', 'de'), 'Bestellung nicht gefunden');
    expect(europeanText('Order not found', 'ar'), isNull);
    expect(europeanText('Something new', 'fr'), isNull);
    expect(europeanCountryName('GB', 'es'), 'Reino Unido');
  });

  testWidgets('follows the phone, also while open; a choice wins and is saved; “Phone language” goes back', (tester) async {
    final store = MemoryPreferencesStore();
    final container = ProviderContainer(overrides: [preferencesStoreProvider.overrideWithValue(store)]);
    addTearDown(container.dispose);
    addTearDown(tester.platformDispatcher.clearLocalesTestValue);
    tester.platformDispatcher.localesTestValue = const [Locale('de', 'AT')];
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const MaterialApp(
          home: Scaffold(body: KLanguagePicker()),
        ),
      ),
    );
    expect(container.read(appLanguageProvider), 'de');
    expect(find.text('Telefonsprache'), findsOneWidget);

    tester.platformDispatcher.localesTestValue = const [Locale('it')];
    await tester.pump();
    expect(container.read(appLanguageProvider), 'it');

    await tester.tap(find.text('Español'));
    await tester.pump();
    expect(container.read(appLanguageProvider), 'es');
    expect(store.values['kinan_lang'], 'es');

    await tester.tap(find.byKey(const Key('language.auto')));
    await tester.pump();
    expect(container.read(appLanguageProvider), 'it');
    expect(store.values.containsKey('kinan_lang'), isFalse);
  });
}
