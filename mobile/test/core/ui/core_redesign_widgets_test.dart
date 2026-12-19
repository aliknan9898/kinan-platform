// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:math' as math;

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/ddp_trust_cluster.dart';
import 'package:kinan_core/core/ui/k_step_indicator.dart';
import 'package:kinan_core/core/ui/tracking_map_card.dart';
import 'package:kinan_core/core/ui/tracking_route_header.dart';
import 'package:kinan_core/core/ui/tracking_timeline_card.dart';
import 'package:material_ui/material_ui.dart';

/// Light / dark × LTR / RTL × 100 % / 200 % text: every shared redesign widget must lay out without overflow.
const _variants = [
  (dark: false, rtl: false, scale: 1.0),
  (dark: true, rtl: false, scale: 1.0),
  (dark: false, rtl: true, scale: 1.0),
  (dark: true, rtl: true, scale: 1.0),
  (dark: false, rtl: false, scale: 2.0),
  (dark: false, rtl: true, scale: 2.0),
  (dark: true, rtl: true, scale: 2.0),
];

String _name(({bool dark, bool rtl, double scale}) v) =>
    '${v.dark ? 'dark' : 'light'}, ${v.rtl ? 'RTL' : 'LTR'}, ${(v.scale * 100).round()}%';

Future<void> _pump(WidgetTester tester, Widget child, {bool dark = false, bool rtl = false, double scale = 1, double width = 360}) {
  tester.view.physicalSize = Size(width, 800);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  return tester.pumpWidget(
    MaterialApp(
      theme: dark ? AppTheme.dark(rtl: rtl) : AppTheme.light(rtl: rtl),
      home: Directionality(
        textDirection: rtl ? TextDirection.rtl : TextDirection.ltr,
        child: MediaQuery(
          data: MediaQueryData(size: Size(width, 800), textScaler: TextScaler.linear(scale)),
          child: Scaffold(body: SingleChildScrollView(child: child)),
        ),
      ),
    ),
  );
}

void main() {
  group('KStepIndicator', () {
    const checkout = ['Address', 'Shipping', 'Payment'];
    const checkoutAr = ['العنوان', 'الشحن', 'الدفع'];
    const ship = ['Route', 'Parcels', 'Customs', 'Payment and confirmation'];

    for (final v in _variants) {
      testWidgets('3 and 4 steps lay out without overflow (${_name(v)})', (tester) async {
        await _pump(
          tester,
          Column(
            children: [
              KStepIndicator(steps: v.rtl ? checkoutAr : checkout, currentIndex: 1),
              const KStepIndicator(steps: ship, currentIndex: 3),
            ],
          ),
          dark: v.dark,
          rtl: v.rtl,
          scale: v.scale,
        );
        expect(tester.takeException(), isNull);
        expect(find.byType(KStepIndicator), findsNWidgets(2));
      });
    }

    testWidgets('completed steps show a check, the current and later steps their number', (tester) async {
      await _pump(tester, const KStepIndicator(steps: checkout, currentIndex: 1));
      expect(find.byIcon(Icons.check), findsOneWidget);
      expect(find.text('1'), findsNothing);
      expect(find.text('2'), findsOneWidget);
      expect(find.text('3'), findsOneWidget);
    });

    testWidgets('the current step is jade, a later step uses the surface colour', (tester) async {
      await _pump(tester, const KStepIndicator(steps: checkout, currentIndex: 1));
      final k = KinanColors.light;
      Color fill(String n) {
        final box = tester.widget<Container>(find.ancestor(of: find.text(n), matching: find.byType(Container)).first);
        return (box.decoration! as BoxDecoration).color!;
      }

      expect(fill('2'), k.jade);
      expect(fill('3'), k.surface);
    });

    testWidgets('an out-of-range index is clamped instead of throwing; past the end means all complete', (tester) async {
      await _pump(tester, const KStepIndicator(steps: checkout, currentIndex: 9));
      expect(tester.takeException(), isNull);
      expect(find.byIcon(Icons.check), findsNWidgets(3));
      await _pump(tester, const KStepIndicator(steps: checkout, currentIndex: -4));
      expect(tester.takeException(), isNull);
      expect(find.byIcon(Icons.check), findsNothing);
      expect(find.text('1'), findsOneWidget);
    });

    testWidgets('with icons: done steps check, current and later steps show their icon; current in marigold', (tester) async {
      const icons = [Icons.receipt_long, Icons.warehouse, Icons.local_shipping];
      await _pump(tester, const KStepIndicator(steps: checkout, currentIndex: 1, icons: icons, accentCurrent: true));
      expect(find.byIcon(Icons.check), findsOneWidget);
      expect(find.byIcon(Icons.receipt_long), findsNothing);
      expect(find.byIcon(Icons.warehouse), findsOneWidget);
      expect(find.byIcon(Icons.local_shipping), findsOneWidget);
      final k = tester.element(find.byType(KStepIndicator)).k;
      final circle = tester.widget<Container>(find.ancestor(of: find.byIcon(Icons.warehouse), matching: find.byType(Container)).first);
      expect((circle.decoration! as BoxDecoration).color, k.marigold);
      // A wrong number of icons is ignored (numbers instead).
      await _pump(tester, const KStepIndicator(steps: checkout, currentIndex: 0, icons: [Icons.receipt_long]));
      expect(find.byIcon(Icons.receipt_long), findsNothing);
      expect(find.text('1'), findsOneWidget);
    });

    testWidgets('steps run from the start side: first step is on the right in Arabic', (tester) async {
      await _pump(tester, const KStepIndicator(steps: checkoutAr, currentIndex: 0), rtl: true);
      expect(tester.getCenter(find.text('العنوان')).dx, greaterThan(tester.getCenter(find.text('الدفع')).dx));
    });

    testWidgets('each step is announced with its position and the current one as selected', (tester) async {
      final semantics = tester.ensureSemantics();
      await _pump(tester, const KStepIndicator(steps: checkout, currentIndex: 1));
      expect(find.bySemanticsLabel('Shipping'), findsOneWidget);
      expect(
        tester.getSemantics(find.bySemanticsLabel('Shipping')),
        matchesSemantics(label: 'Shipping', value: '2/3', isSelected: true, hasSelectedState: true),
      );
      semantics.dispose();
    });
  });

  group('TrackingRouteHeader', () {
    for (final v in _variants) {
      testWidgets('lays out without overflow with long hub names (${_name(v)})', (tester) async {
        await _pump(
          tester,
          TrackingRouteHeader(
            fromLabel: v.rtl ? 'مستودع كنان — غوانزو، الصين' : 'KINAN warehouse — Guangzhou, China',
            toLabel: v.rtl ? 'مانشستر، المملكة المتحدة' : 'Manchester, United Kingdom',
            etaLabel: v.rtl ? 'الوصول المتوقع: 24–27 ديسمبر' : 'Estimated arrival: 24–27 December',
            progress: .4,
          ),
          dark: v.dark,
          rtl: v.rtl,
          scale: v.scale,
        );
        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('the origin hub sits on the start side (left in English, right in Arabic)', (tester) async {
      await _pump(tester, const TrackingRouteHeader(fromLabel: 'From', toLabel: 'To', etaLabel: 'ETA', progress: .5));
      expect(tester.getCenter(find.text('From')).dx, lessThan(tester.getCenter(find.text('To')).dx));
      await _pump(tester, const TrackingRouteHeader(fromLabel: 'From', toLabel: 'To', etaLabel: 'ETA', progress: .5), rtl: true);
      expect(tester.getCenter(find.text('From')).dx, greaterThan(tester.getCenter(find.text('To')).dx));
    });

    testWidgets('progress outside 0–1 (or NaN) is clamped before painting', (tester) async {
      for (final p in [-1.0, 2.0, double.nan]) {
        await _pump(tester, TrackingRouteHeader(fromLabel: 'A', toLabel: 'B', etaLabel: 'ETA', progress: p));
        expect(tester.takeException(), isNull);
        final painter = tester
            .widget<CustomPaint>(find.byWidgetPredicate((w) => w is CustomPaint && w.painter is RouteArcPainter))
            .painter!;
        expect((painter as RouteArcPainter).progress, inInclusiveRange(0, 1));
      }
    });

    test('the route point moves from the start hub to the end hub and mirrors in RTL', () {
      const size = Size(360, 230);
      final ltrStart = RouteArcPainter.at(size, 0, rtl: false);
      final ltrEnd = RouteArcPainter.at(size, 1, rtl: false);
      expect(ltrStart.dx, lessThan(ltrEnd.dx));
      expect(RouteArcPainter.at(size, 0, rtl: true), ltrEnd);
      expect(RouteArcPainter.at(size, 1, rtl: true), ltrStart);
      expect(RouteArcPainter.at(size, .5, rtl: false).dy, lessThan(ltrStart.dy), reason: 'the arc bows upwards');
    });

    testWidgets('screen readers get one summary of the route and the ETA', (tester) async {
      final semantics = tester.ensureSemantics();
      await _pump(tester, const TrackingRouteHeader(fromLabel: 'Guangzhou', toLabel: 'London', etaLabel: 'Arrives Friday', progress: .3));
      expect(find.bySemanticsLabel('Guangzhou → London, Arrives Friday'), findsOneWidget);
      semantics.dispose();
    });
  });

  group('TrackingMapCard', () {
    const china = GeoPoint(23.1, 113.3);
    for (final v in _variants) {
      for (final dest in ['MT', 'GB', 'US', 'AE']) {
        testWidgets('lays out without overflow to $dest (${_name(v)})', (tester) async {
          await _pump(
            tester,
            TrackingMapCard(
              origin: china,
              destination: GeoPoint.ofCountry(dest)!,
              originLabel: v.rtl ? 'مستودع كنان، الصين' : 'KINAN warehouse, China',
              destinationLabel: v.rtl ? 'مانشستر، المملكة المتحدة' : 'Manchester, United Kingdom',
              statusLabel: v.rtl ? 'في التخليص الجمركي' : 'In customs clearance',
              chipLabel: v.rtl ? 'تتبع عبر SFC' : 'Tracked by SFC',
              progress: .7,
            ),
            dark: v.dark,
            rtl: v.rtl,
            scale: v.scale,
          );
          expect(tester.takeException(), isNull);
        });
      }
    }

    test('country label points: known ISO codes in any case, null otherwise', () {
      expect(GeoPoint.ofCountry('mt'), isNotNull);
      expect(GeoPoint.ofCountry(' GB '), isNotNull);
      expect(GeoPoint.ofCountry('XX'), isNull);
      expect(GeoPoint.ofCountry(null), isNull);
      final gb = GeoPoint.ofCountry('GB')!;
      expect(gb.lat, inInclusiveRange(50, 59));
      expect(gb.lon, inInclusiveRange(-6, 2));
    });

    test('the viewport keeps both ends inside the box, west on the left', () {
      const size = Size(360, 220);
      for (final dest in ['MT', 'GB', 'US', 'AE', 'AU', 'CN']) {
        final to = GeoPoint.ofCountry(dest)!;
        final view = MapViewport.fit(size, china, to);
        for (final p in [view.toScreen(china), view.toScreen(to)]) {
          expect(p.dx, inInclusiveRange(0, size.width), reason: dest);
          expect(p.dy, inInclusiveRange(0, size.height), reason: dest);
        }
        if (to.lon < china.lon - 1) expect(view.toScreen(to).dx, lessThan(view.toScreen(china).dx), reason: dest);
      }
    });

    test('the map has land under China and Europe, and sea in the middle of the Indian Ocean', () {
      final view = MapViewport.fit(const Size(360, 220), china, GeoPoint.ofCountry('MT')!);
      final dots = WorldRoutePainter.landDots(view);
      expect(dots, isNotEmpty);
      bool landNear(Offset p) => dots.any((d) => (d - p).distance < 8);
      expect(landNear(view.toScreen(const GeoPoint(30, 105))), isTrue, reason: 'China');
      expect(landNear(view.toScreen(const GeoPoint(48, 10))), isTrue, reason: 'Europe');
      expect(landNear(view.toScreen(const GeoPoint(-5, 75))), isFalse, reason: 'Indian Ocean');
    });

    testWidgets('geography is not mirrored in Arabic; the vehicle moves along the route', (tester) async {
      final malta = GeoPoint.ofCountry('MT')!;
      Future<Offset> vehicle({required bool rtl, required double p}) async {
        await _pump(
          tester,
          TrackingMapCard(origin: china, destination: malta, originLabel: 'CN', destinationLabel: 'MT', statusLabel: 'S', progress: p),
          rtl: rtl,
        );
        return tester.getCenter(find.byKey(const Key('trackingMap.vehicle')));
      }

      final start = await vehicle(rtl: false, p: 0);
      final end = await vehicle(rtl: false, p: 1);
      expect(end.dx, lessThan(start.dx), reason: 'Malta is west of China');
      expect(await vehicle(rtl: true, p: 0), start);
      expect(tester.getCenter(find.text('MT')).dx, lessThan(tester.getCenter(find.text('CN')).dx));
    });

    test('heading follows the route: climbing at the start, level at the top, descending at the end', () {
      const a = Offset(300, 150);
      const b = Offset(60, 150);
      expect(WorldRoutePainter.heading(a, b, .5), closeTo(math.pi, 1e-9), reason: 'westward at the top of the arc');
      expect(math.sin(WorldRoutePainter.heading(a, b, 0)), lessThan(0), reason: 'screen y decreases: climbing');
      expect(math.sin(WorldRoutePainter.heading(a, b, 1)), greaterThan(0), reason: 'descending');
    });

    testWidgets('an oriented vehicle is turned; an unoriented one is not', (tester) async {
      Future<double> angle({required bool orient}) async {
        await _pump(
          tester,
          TrackingMapCard(
            origin: china,
            destination: GeoPoint.ofCountry('MT')!,
            originLabel: 'A',
            destinationLabel: 'B',
            statusLabel: 'S',
            progress: .5,
            vehicleIcon: Icons.flight,
            orientVehicle: orient,
          ),
        );
        final m = tester.widget<Transform>(find.ancestor(of: find.byIcon(Icons.flight), matching: find.byType(Transform)).first).transform;
        return math.atan2(m.entry(1, 0), m.entry(0, 0));
      }

      expect(await angle(orient: false), 0);
      expect((await angle(orient: true)).abs(), greaterThan(1), reason: 'the plane points west, not up');
    });

    testWidgets('one summary for screen readers', (tester) async {
      final semantics = tester.ensureSemantics();
      await _pump(
        tester,
        TrackingMapCard(
          origin: china,
          destination: GeoPoint.ofCountry('GB')!,
          originLabel: 'China',
          destinationLabel: 'London',
          statusLabel: 'In customs',
          progress: .8,
        ),
      );
      expect(find.bySemanticsLabel('China → London, In customs'), findsOneWidget);
      semantics.dispose();
    });
  });

  group('DdpTrustCluster', () {
    const en = (d: 'Duties included, 5–8 days', r: '30-day returns', p: 'Secure payment by Stripe', s: 'EU/UK product safety (GPSR)');
    const ar = (d: 'الرسوم مشمولة، 5–8 أيام', r: 'إرجاع خلال 30 يومًا', p: 'دفع آمن عبر Stripe', s: 'سلامة المنتج (GPSR)');

    for (final v in _variants) {
      testWidgets('lays out without overflow (${_name(v)})', (tester) async {
        final l = v.rtl ? ar : en;
        await _pump(
          tester,
          DdpTrustCluster(deliveryLabel: l.d, returnsLabel: l.r, paymentLabel: l.p, safetyLabel: l.s),
          dark: v.dark,
          rtl: v.rtl,
          scale: v.scale,
          width: 320,
        );
        expect(tester.takeException(), isNull);
        for (final t in [l.d, l.r, l.p, l.s]) {
          expect(find.text(t), findsOneWidget);
        }
      });
    }

    testWidgets('items follow the reading direction: delivery first on the start side', (tester) async {
      await _pump(tester, DdpTrustCluster(deliveryLabel: ar.d, returnsLabel: ar.r, paymentLabel: ar.p, safetyLabel: ar.s), rtl: true);
      expect(tester.getCenter(find.text(ar.d)).dx, greaterThan(tester.getCenter(find.text(ar.s)).dx));
    });

    testWidgets('each item is one semantics node with its label (icons are decorative)', (tester) async {
      final semantics = tester.ensureSemantics();
      await _pump(tester, DdpTrustCluster(deliveryLabel: en.d, returnsLabel: en.r, paymentLabel: en.p, safetyLabel: en.s));
      for (final t in [en.d, en.r, en.p, en.s]) {
        expect(find.bySemanticsLabel(t), findsOneWidget);
      }
      semantics.dispose();
    });
  });

  group('TrackingTimelineCard', () {
    List<TimelineEntry> entries(int n, {bool ar = false}) => [
      for (var i = n; i >= 1; i--)
        TimelineEntry(
          title: ar
              ? 'تحديث رقم $i: الشحنة في طريقها إلى مركز الفرز الدولي'
              : 'Update $i: the parcel is on its way to the international sorting centre',
          time: '1$i Dec · 10:0$i',
          detail: ar ? 'مركز $i' : 'Hub $i',
        ),
    ];

    for (final v in _variants) {
      testWidgets('lays out without overflow (${_name(v)})', (tester) async {
        await _pump(
          tester,
          TrackingTimelineCard(
            entries: entries(6, ar: v.rtl),
            showAllLabel: 'Show all',
            showLessLabel: 'Show less',
          ),
          dark: v.dark,
          rtl: v.rtl,
          scale: v.scale,
        );
        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('folds to four entries and toggles all / fewer', (tester) async {
      await _pump(tester, TrackingTimelineCard(entries: entries(6), showAllLabel: 'Show all', showLessLabel: 'Show less'));
      expect(find.textContaining('Update 6'), findsOneWidget);
      expect(find.textContaining('Update 3'), findsOneWidget);
      expect(find.textContaining('Update 2'), findsNothing);
      await tester.tap(find.text('Show all'));
      await tester.pump();
      expect(find.textContaining('Update 1'), findsOneWidget);
      await tester.ensureVisible(find.text('Show less'));
      await tester.tap(find.text('Show less'));
      await tester.pump();
      expect(find.textContaining('Update 1'), findsNothing);
    });

    testWidgets('no toggle for a short journey; nothing drawn for none', (tester) async {
      await _pump(tester, TrackingTimelineCard(entries: entries(3), showAllLabel: 'Show all', showLessLabel: 'Show less'));
      expect(find.text('Show all'), findsNothing);
      expect(find.byIcon(Icons.check), findsNWidgets(2), reason: 'older entries carry a check, the newest a marigold dot');
      await _pump(tester, const TrackingTimelineCard(entries: [], showAllLabel: 'Show all', showLessLabel: 'Show less'));
      expect(find.byType(Text), findsNothing);
    });

    testWidgets('the time sits on the end side of the title', (tester) async {
      await _pump(tester, TrackingTimelineCard(entries: entries(1), showAllLabel: 'a', showLessLabel: 'b'));
      final time = find.byWidgetPredicate((w) => w is Text && w.data == entries(1).first.time);
      expect(tester.getCenter(time).dx, greaterThan(tester.getCenter(find.textContaining('Update 1')).dx));
    });

    testWidgets('the rail is on the start side: right in Arabic', (tester) async {
      await _pump(tester, TrackingTimelineCard(entries: entries(2, ar: true), showAllLabel: 'a', showLessLabel: 'b'), rtl: true);
      final check = tester.getCenter(find.byIcon(Icons.check));
      expect(check.dx, greaterThan(tester.getCenter(find.textContaining('تحديث رقم 1')).dx));
    });
  });
}
