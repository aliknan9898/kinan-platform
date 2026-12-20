// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

Widget _app(Widget child, {Locale locale = const Locale('en'), bool dark = false}) => MaterialApp(
  locale: locale,
  supportedLocales: const [Locale('en'), Locale('ar')],
  localizationsDelegates: GlobalMaterialLocalizations.delegates,
  theme: dark ? AppTheme.dark() : AppTheme.light(),
  home: Scaffold(body: child),
);

void main() {
  test('isForbidden is true only for a 403', () {
    expect(isForbidden(const ApiException(ApiErrorKind.forbidden, statusCode: 403)), isTrue);
    expect(isForbidden(const ApiException(ApiErrorKind.unauthorized, statusCode: 401)), isFalse);
    expect(isForbidden(Exception('x')), isFalse);
  });

  testWidgets('No access: polite text, neutral gray (never green) and a way back', (tester) async {
    var back = 0;
    await tester.pumpWidget(_app(NoAccessView(onBack: () => back++)));
    expect(find.text('You don’t have access to this section'), findsOneWidget);
    expect(find.text('Back to my sections'), findsOneWidget);
    final circle = tester.widget<DecoratedBox>(
      find.descendant(of: find.byKey(const Key('state.noAccess')), matching: find.byType(DecoratedBox)).first,
    );
    expect((circle.decoration as BoxDecoration).color, const Color(0xFFE4E9E6));
    await tester.tap(find.byKey(const Key('noAccess.back')));
    expect(back, 1);
  });

  testWidgets('No access in Arabic, dark mode', (tester) async {
    await tester.pumpWidget(_app(const NoAccessView(), locale: const Locale('ar'), dark: true));
    expect(find.text('لا يوجد لديك وصول لهذا القسم'), findsOneWidget);
    final circle = tester.widget<DecoratedBox>(
      find.descendant(of: find.byKey(const Key('state.noAccess')), matching: find.byType(DecoratedBox)).first,
    );
    expect((circle.decoration as BoxDecoration).color, const Color(0xFF2A3833));
    expect(find.byKey(const Key('noAccess.back')), findsNothing);
  });
}
