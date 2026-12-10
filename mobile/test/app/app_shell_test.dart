// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart' show Banner, Widget;
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/config/app_config.dart';
import 'package:kinan_shop/core/di/providers.dart';
import 'package:kinan_shop/core/storage/token_store.dart';

void main() {
  Widget app(String flavor, String url) => ProviderScope(
    overrides: [
      appConfigProvider.overrideWithValue(AppConfig.parse(flavor: flavor, apiBaseUrl: url)),
      tokenStoreProvider.overrideWithValue(InMemoryTokenStore()),
    ],
    child: const KinanApp(),
  );

  testWidgets('opens without sign-in (guest browsing); non-prod builds carry a flavor banner', (tester) async {
    await tester.pumpWidget(app('dev', 'http://10.0.2.2:3000'));
    expect(find.text('KINAN'), findsOneWidget);
    expect(find.byWidgetPredicate((w) => w is Banner && w.message == 'DEV'), findsOneWidget);
    await tester.pumpWidget(app('prod', 'https://kinan.shop'));
    expect(find.byType(Banner), findsNothing);
  });

  testWidgets('a misbuilt binary shows the configuration error instead of starting', (tester) async {
    await tester.pumpWidget(const MisconfiguredApp(message: 'API_BASE_URL is empty for staging'));
    expect(find.textContaining('API_BASE_URL is empty'), findsOneWidget);
  });
}
