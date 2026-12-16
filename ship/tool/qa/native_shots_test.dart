// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

// Visual QA (opt-in, not part of `flutter test`): renders the real Kinan Ship app against a LOCAL backend in demo mode
// (KINAN_SHIP_MODE=demo, empty temporary DATA_DIR) and saves PNG screenshots to compare with public/ship.html
// (tool/qa/web_shots.js).
//
//   KINAN_QA_BACKEND=http://127.0.0.1:3999 KINAN_QA_OUT=/tmp/ship-shots flutter test tool/qa/native_shots_test.dart
//
// Only http://127.0.0.1 / localhost is accepted: this never talks to production. Demo carriers, test payment only.

import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/config/app_config.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/profile_cache.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_device/site_links.dart';
import 'package:kinan_ship/app.dart';
import 'package:kinan_ship/composition.dart';
import 'package:kinan_ship/core/ship_links.dart';
import 'package:kinan_ship/features/bookings/bookings_module.dart';
import 'package:material_ui/material_ui.dart';

import '../../test/support/ship_test_app.dart' show MemorySavedBookings;

class _RealHttp extends HttpOverrides {}

final _backend = Platform.environment['KINAN_QA_BACKEND'];
final _out = Platform.environment['KINAN_QA_OUT'] ?? '/tmp/kinan-ship-shots';

Future<void> _loadFonts() async {
  final manifest = jsonDecode(await rootBundle.loadString('FontManifest.json')) as List<Object?>;
  for (final f in manifest.cast<Map<String, Object?>>()) {
    final loader = FontLoader(f['family']! as String);
    for (final a in (f['fonts']! as List).cast<Map<String, Object?>>()) {
      loader.addFont(rootBundle.load(a['asset']! as String));
    }
    await loader.load();
  }
}

void main() {
  final backend = _backend;
  final skip = backend == null || !RegExp(r'^http://(127\.0\.0\.1|localhost):\d+$').hasMatch(backend);

  Future<void> wait(WidgetTester t, [int n = 6]) async {
    for (var i = 0; i < n; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 300)));
      await t.pump(const Duration(milliseconds: 100));
    }
  }

  Future<void> tap(WidgetTester t, Key key) async {
    if (find.byKey(key).evaluate().isEmpty) {
      final list = find.descendant(of: find.byType(ListView).last, matching: find.byType(Scrollable)).first;
      await t.scrollUntilVisible(find.byKey(key), 300, scrollable: list);
    }
    await t.ensureVisible(find.byKey(key));
    await t.pump(const Duration(milliseconds: 400));
    await t.tap(find.byKey(key));
    await t.pump();
    await wait(t);
  }

  Future<void> type(WidgetTester t, String key, String text) async {
    await t.enterText(find.byKey(Key(key)), text);
    await t.pump();
  }

  Future<void> fillShipment(WidgetTester t, String lang) async {
    await type(t, 'ship.from.city', 'London');
    await type(t, 'ship.from.postal_code', 'SW1A 1AA');
    await type(t, 'ship.to.city', 'Valletta');
    await type(t, 'ship.to.postal_code', 'VLT 1000');
    await type(t, 'ship.parcels.0.weight_kg', '2');
    for (final f in ['length_cm', 'width_cm', 'height_cm']) {
      await type(t, 'ship.parcels.0.$f', '30');
    }
    await type(t, 'ship.goods.description', 'Books');
    await type(t, 'ship.goods.value', '40');
    await tap(t, const Key('ship.compare'));
  }

  Future<void> fillBooking(WidgetTester t) async {
    const people = {
      'sender': ['Ann Sender', '+44 20 7946 0000', 'ann@example.test', '1 Test Street'],
      'receiver': ['Rob Receiver', '+356 2100 0000', '', '2 Republic Street'],
    };
    for (final MapEntry(key: who, value: v) in people.entries) {
      await type(t, 'book.$who.name', v[0]);
      await type(t, 'book.$who.phone', v[1]);
      await type(t, 'book.$who.email', v[2]);
      await type(t, 'book.$who.line1', v[3]);
    }
    await tap(t, const Key('book.no_prohibited'));
    await tap(t, const Key('book.accept_terms'));
  }

  /// [step]: form · offers (scrolled to the results) · booking (form filled) · status (after the test payment).
  Future<void> shoot(WidgetTester tester, String name, String step, {String lang = 'en', double height = 1520}) async {
    HttpOverrides.global = _RealHttp();
    await tester.runAsync(_loadFonts);
    tester.view
      ..physicalSize = Size(390, height)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final container = ProviderContainer(
      overrides: [
        ...shipOverrides,
        appConfigProvider.overrideWithValue(AppConfig.parse(flavor: 'dev', apiBaseUrl: backend!)),
        savedPreferencesProvider.overrideWithValue(SavedPreferences(language: lang, theme: 'light')),
        preferencesStoreProvider.overrideWithValue(MemoryPreferencesStore()),
        tokenStoreProvider.overrideWithValue(InMemoryTokenStore()),
        profileCacheProvider.overrideWithValue(InMemoryProfileCache()),
        savedBookingsStoreProvider.overrideWithValue(MemorySavedBookings()),
        openSitePageProvider.overrideWithValue((_) async {}),
        openExternalProvider.overrideWithValue((_) async => true),
      ],
    );
    addTearDown(container.dispose);
    final key = GlobalKey();
    await tester.pumpWidget(
      RepaintBoundary(
        key: key,
        child: UncontrolledProviderScope(container: container, child: const ShipApp()),
      ),
    );
    await wait(tester, 8);
    await tester.runAsync(
      () => precacheImage(const AssetImage('assets/images/logo-ship.png'), tester.element(find.byType(Scaffold).first)),
    );
    if (step != 'form') await fillShipment(tester, lang);
    if (step == 'offers') {
      await tester.ensureVisible(find.byKey(const Key('ship.status')));
      final list = find.descendant(of: find.byType(ListView).last, matching: find.byType(Scrollable)).first;
      await tester.drag(list, const Offset(0, 120));
      await tester.pump(const Duration(seconds: 1));
    }
    if (step == 'booking' || step == 'status') {
      final first = find.byWidgetPredicate((w) => w.key is ValueKey<String> && (w.key! as ValueKey<String>).value.endsWith('.choose'));
      await tap(tester, (tester.widget(first.first)).key!);
      final book = find.byWidgetPredicate((w) => w.key is ValueKey<String> && (w.key! as ValueKey<String>).value.endsWith('.book'));
      await tap(tester, tester.widget(book.first).key!);
      await fillBooking(tester);
    }
    if (step == 'status') {
      await tap(tester, const Key('book.submit'));
      await wait(tester, 8);
      await tap(tester, const Key('status.demoPay'));
      await wait(tester, 8);
    }
    await tester.pump(const Duration(seconds: 1));
    expect(tester.takeException(), isNull);
    final boundary = key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
    final bytes = await tester.runAsync(() async {
      final image = await boundary.toImage();
      return (await image.toByteData(format: ui.ImageByteFormat.png))!.buffer.asUint8List();
    });
    Directory(_out).createSync(recursive: true);
    File('$_out/$name.png').writeAsBytesSync(bytes!);
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.runAsync(() => Future<void>.delayed(const Duration(seconds: 1)));
    await tester.pump(const Duration(seconds: 16));
    await tester.runAsync(() => Future<void>.delayed(const Duration(seconds: 1)));
    await tester.pump(const Duration(seconds: 16));
  }

  for (final (name, step, lang) in [
    ('app_form', 'form', 'en'),
    ('app_form_ar', 'form', 'ar'),
    ('app_offers', 'offers', 'en'),
    ('app_offers_ar', 'offers', 'ar'),
    ('app_booking', 'booking', 'en'),
    ('app_status', 'status', 'en'),
    ('app_status_ar', 'status', 'ar'),
  ]) {
    testWidgets(name, (t) => shoot(t, name, step, lang: lang), skip: skip);
  }
}
