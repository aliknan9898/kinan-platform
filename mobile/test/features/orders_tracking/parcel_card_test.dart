import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/features/orders_tracking/domain/order_tracking.dart';
import 'package:kinan_shop/features/orders_tracking/presentation/parcel_card.dart';
import 'package:kinan_shop/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  for (final lang in ['ar', 'en']) {
    testWidgets('Only a current carrier location gets a schematic route ($lang)', (tester) async {
      final strings = await AppLocalizations.delegate.load(Locale(lang));
      Future<void> show(String? place) async {
        await tester.pumpWidget(
          MaterialApp(
            locale: Locale(lang),
            supportedLocales: AppLocalizations.supportedLocales,
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            home: Scaffold(
              body: ListView(
                children: [
                  ParcelCard(
                    number: 'KN123',
                    carrier: 'Test',
                    events: [
                      TrackingEvent(text: 'Departure', place: place),
                      const TrackingEvent(text: 'Received', place: 'Earlier location'),
                    ],
                  ),
                ],
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
      }

      await show(null);
      expect(find.text(strings.parcelRoute), findsNothing);
      await show('London');
      expect(find.text(strings.parcelRoute), findsOneWidget);
      expect(find.byTooltip(strings.parcelCopy), findsOneWidget);
      expect(find.text(strings.parcelPrevious), findsOneWidget);
      await tester.ensureVisible(find.text(strings.parcelAllUpdates));
      await tester.tap(find.text(strings.parcelAllUpdates));
      await tester.pumpAndSettle();
      expect(find.text('Received'), findsOneWidget);
    });
  }
}
