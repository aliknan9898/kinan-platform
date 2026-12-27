// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_ship/features/bookings/domain/booking.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/ship_test_app.dart';

const _session = AuthTokens(accessToken: 'tok-1');

Future<void> _fillShipment(WidgetTester tester) async {
  await tester.enterText(find.byKey(const Key('ship.from.city')), 'London');
  await tester.enterText(find.byKey(const Key('ship.to.city')), 'Valletta');
  await tester.enterText(find.byKey(const Key('ship.parcels.0.weight_kg')), '2');
  for (final f in ['length_cm', 'width_cm', 'height_cm']) {
    await tester.enterText(find.byKey(Key('ship.parcels.0.$f')), '20');
  }
  await tester.enterText(find.byKey(const Key('ship.goods.description')), 'Books');
  await tester.enterText(find.byKey(const Key('ship.goods.value')), '40');
}

Future<void> _tap(WidgetTester tester, Key key) async {
  if (find.byKey(key).evaluate().isEmpty) {
    // Lazily built list: scroll the top page's list until the widget is built.
    final list = find.descendant(of: find.byType(ListView).last, matching: find.byType(Scrollable)).first;
    await tester.scrollUntilVisible(find.byKey(key), 300, scrollable: list);
  }
  await tester.ensureVisible(find.byKey(key));
  await tester.pumpAndSettle();
  await tester.tap(find.byKey(key));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('closed to guests: opening-soon page, staff sign-in opens it', (tester) async {
    final app = ShipTestApp(
      (o, n) => backend(
        extra: (o) =>
            o.uri.path == '/api/ship/config' && !o.headers.containsKey('Authorization') ? json(404, {'error': 'Not found'}) : null,
      )(o, n),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    expect(find.text('Opening soon'), findsOneWidget);
    await _tap(tester, const Key('soon.signin'));
    await tester.enterText(find.byKey(const Key('signin.email')), 'ops@example.test');
    await tester.enterText(find.byKey(const Key('signin.password')), 'pw-test');
    await _tap(tester, const Key('signin.submit'));
    expect(find.byKey(const Key('ship.home')), findsOneWidget);
    expect(find.text('Send a parcel'), findsOneWidget);
    final login = app.adapter.to('/api/auth/login').single;
    expect((login.data as Map)['email'], 'ops@example.test');
    expect((login.data as Map).containsKey('app'), isFalse);
  });

  testWidgets('a staff account the server keeps out is told so and can sign out', (tester) async {
    final app = ShipTestApp(backend(open: false), session: _session);
    addTearDown(app.dispose);
    await app.pump(tester);
    expect(find.byKey(const Key('soon.notAllowed')), findsOneWidget);
    await _tap(tester, const Key('soon.signout'));
    expect(app.adapter.to('/api/auth/logout'), hasLength(1));
    expect(await app.tokens.read(), isNull);
    expect(find.byKey(const Key('soon.signin')), findsOneWidget);
  });

  testWidgets('server field errors show under their fields, then clear on edit', (tester) async {
    final app = ShipTestApp(
      backend(
        extra: (o) => o.uri.path == '/api/ship/quotes'
            ? json(400, {
                'error': 'Check the shipment details',
                'details': {'from.city': 'Enter the town or city', 'parcels.0.weight_kg': 'Enter the weight'},
              })
            : null,
      ),
      session: _session,
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await _tap(tester, const Key('ship.compare'));
    expect(find.text('Enter the town or city'), findsOneWidget);
    expect(find.text('Enter the weight'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('ship.from.city')), 'London');
    await tester.pumpAndSettle();
    expect(find.text('Enter the town or city'), findsNothing);
  });

  testWidgets('compare: sends the shipment, sorts offers, books, pays (test), prints the label', (tester) async {
    final app = ShipTestApp(backend(), session: _session);
    addTearDown(app.dispose);
    await app.pump(tester);
    expect(find.byKey(const Key('ship.demo')), findsOneWidget);
    await _fillShipment(tester);
    await _tap(tester, const Key('ship.compare'));

    final sent = app.adapter.to('/api/ship/quotes').single.data as Map;
    expect(sent['from'], {'country': 'GB', 'city': 'London', 'postal_code': ''});
    expect((sent['to'] as Map)['country'], 'MT');
    expect(find.text('2 offers · charged weight 3 kg'), findsOneWidget);
    expect(find.text('€18.00'), findsOneWidget);
    expect(find.text('€33.00'), findsOneWidget);
    // Cheapest first, then fastest first.
    double y(String id) => tester.getTopLeft(find.byKey(Key('offer.$id'))).dy;
    expect(y('slow') < y('fast'), isTrue);
    await _tap(tester, const Key('ship.sort'));
    await tester.tap(find.descendant(of: find.byKey(const Key('ship.sort')), matching: find.text('Fastest delivery')));
    await tester.pumpAndSettle();
    expect(y('fast') < y('slow'), isTrue);

    await _tap(tester, const Key('offer.fast.choose'));
    await _tap(tester, const Key('offer.fast.book'));
    expect(find.byKey(const Key('book.offer')), findsOneWidget);
    await tester.enterText(find.byKey(const Key('book.sender.name')), 'Ann Sender');
    await tester.enterText(find.byKey(const Key('book.receiver.name')), 'Rob Receiver');
    await _tap(tester, const Key('book.no_prohibited'));
    await _tap(tester, const Key('book.accept_terms'));
    await _tap(tester, const Key('book.submit'));

    final b = app.adapter.to('/api/ship/bookings').single.data as Map;
    expect(b['quote_id'], 'q1');
    expect(b['option_id'], 'fast');
    expect(b['accept_terms'], isTrue);
    expect((b['sender'] as Map)['name'], 'Ann Sender');
    expect(app.saved.items.single.token, 'secret-t');
    expect(find.text('Your booking'), findsOneWidget);
    expect(find.text('Waiting for payment'), findsOneWidget);
    expect(app.adapter.to('/api/ship/bookings/KS-1001').single.query['t'], 'secret-t');

    await _tap(tester, const Key('status.demoPay'));
    expect(find.text('Paid'), findsWidgets);
    // No stages on phones (owner, 25 Dec 2026): the status name and the carrier's updates tell where the parcel is.
    expect(find.byKey(const Key('tracking.timeline')), findsNothing);
    expect(find.byKey(const Key('status.label')), findsOneWidget);
    await _tap(tester, const Key('status.label.print'));
    expect(app.shared, ['Kinan-Ship-label-KS-1001.pdf']);
  });

  testWidgets('shipping terms: each offer says its own, DAP must be accepted, unconfirmed cannot be chosen', (tester) async {
    Map<String, dynamic> offer(String id, String? incoterm, String label, {bool form = false}) => {
      ...(quote()['options'] as List).first as Map<String, dynamic>,
      'id': id,
      'duties_taxes_minor': 0,
      'door_to_door': false,
      'bookable': incoterm != null,
      'customs_form': form,
      'terms': terms(incoterm, label),
    };
    final offers = [
      offer('dap', 'DAP', 'DAP – Import charges may be payable on delivery'),
      offer('none', null, 'Shipping terms unconfirmed'),
      offer('form', 'DAP', 'DAP – Import charges may be payable on delivery', form: true),
    ];
    final app = ShipTestApp(
      backend(extra: (o) => o.uri.path == '/api/ship/quotes' ? json(200, {...quote(), 'options': offers}) : null),
      session: _session,
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    // Tall enough for every offer: the list builds only what is on screen
    await tester.binding.setSurfaceSize(const Size(400, 4000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpAndSettle();
    await _fillShipment(tester);
    await _tap(tester, const Key('ship.compare'));
    expect((app.adapter.to('/api/ship/quotes').single.data as Map)['shows_terms'], isTrue);
    expect(find.text('Shipping terms unconfirmed'), findsOneWidget);
    expect(find.textContaining('delivered duty paid'), findsNothing);
    expect(find.text('Cannot be booked yet'), findsOneWidget);
    await _tap(tester, const Key('offer.form.choose'));
    expect(app.opened, ['/ship']);
    expect(find.byKey(const Key('offer.form.book')), findsNothing);
    await _tap(tester, const Key('offer.none.choose'));
    expect(find.byKey(const Key('offer.none.book')), findsNothing);
    await _tap(tester, const Key('offer.dap.choose'));
    await _tap(tester, const Key('offer.dap.book'));
    expect(find.byKey(const Key('book.terms')), findsOneWidget);
    expect(find.byKey(const Key('book.accept_exw')), findsNothing);
    await _tap(tester, const Key('book.accept_duties'));
    await _tap(tester, const Key('book.submit'));
    final b = app.adapter.to('/api/ship/bookings').single.data as Map;
    expect([b['incoterm'], b['accept_duties'], b['accept_exw']], ['DAP', true, false]);
  });

  testWidgets('a carrier label link opens in the browser', (tester) async {
    final app = ShipTestApp(
      backend(
        extra: (o) => switch (o.uri.path) {
          '/api/ship/bookings/KS-1001' => json(200, booking(status: 'paid', label: true)),
          '/api/ship/bookings/KS-1001/label' => json(
            302,
            {},
            headers: {
              'location': ['https://carrier.example/label/1'],
            },
          ),
          _ => null,
        },
      ),
      session: _session,
    );
    addTearDown(app.dispose);
    app.saved.items.add(const SavedBooking('KS-1001', 'secret-t'));
    await app.pump(tester);
    await _tap(tester, const Key('home.bookings'));
    await tester.tap(find.textContaining('KS-1001'));
    await tester.pumpAndSettle();
    await _tap(tester, const Key('status.label.print'));
    expect(app.external.single.toString(), 'https://carrier.example/label/1');
  });

  testWidgets('a real payment opens Stripe in the browser', (tester) async {
    final app = ShipTestApp(
      backend(
        extra: (o) => o.uri.path == '/api/ship/bookings/KS-1001'
            ? json(200, {...booking(demoPayment: false), 'pay_url': 'https://checkout.stripe.com/c/pay/cs_test_1'})
            : null,
      ),
      session: _session,
    );
    addTearDown(app.dispose);
    app.saved.items.add(const SavedBooking('KS-1001', 'secret-t'));
    await app.pump(tester);
    await _tap(tester, const Key('home.bookings'));
    await tester.tap(find.textContaining('KS-1001'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('status.demoPay')), findsNothing);
    await _tap(tester, const Key('status.pay'));
    expect(app.external.single.host, 'checkout.stripe.com');
  });

  testWidgets('my bookings: remove one from the phone; sign-out erases the rest but keeps language', (tester) async {
    final app = ShipTestApp(backend(), session: _session);
    addTearDown(app.dispose);
    app.saved.items.addAll(const [SavedBooking('KS-1001', 'a'), SavedBooking('KS-1002', 'b')]);
    await app.pump(tester);
    await _tap(tester, const Key('home.bookings'));
    await _tap(tester, const Key('bookings.KS-1002.forget'));
    expect(app.saved.items.map((e) => e.ref), ['KS-1001']);
    await tester.pageBack();
    await tester.pumpAndSettle();

    expect(find.byIcon(Icons.settings_outlined), findsNothing, reason: 'settings live in Account');
    await _tap(tester, const Key('home.account'));
    expect(find.byKey(const Key('account.avatar')), findsOneWidget);
    await tester.tap(find.text('العربية'));
    await tester.pumpAndSettle();
    expect(app.container.read(appLanguageProvider), 'ar');
    await _tap(tester, const Key('account.signout'));
    expect(app.saved.items, isEmpty);
    expect(await app.tokens.read(), isNull);
    expect(app.preferences.values['kinan_lang'], 'ar');
  });

  testWidgets('Arabic: right to left, Arabic country names, theme stays light until chosen', (tester) async {
    final app = ShipTestApp(backend(), session: _session, language: 'ar');
    addTearDown(app.dispose);
    await app.pump(tester);
    expect(Directionality.of(tester.element(find.byKey(const Key('ship.list')))), TextDirection.rtl);
    expect(find.text('المملكة المتحدة'), findsOneWidget);
    expect(app.container.read(themeModeProvider), ThemeMode.light);
  });

  testWidgets('offline: the form says so and keeps the fields', (tester) async {
    final app = ShipTestApp(backend(extra: (o) => o.uri.path == '/api/ship/quotes' ? offline(o) : null), session: _session);
    addTearDown(app.dispose);
    await app.pump(tester);
    await _fillShipment(tester);
    await _tap(tester, const Key('ship.compare'));
    expect(find.byKey(const Key('ship.formError')), findsOneWidget);
    expect(find.text('London'), findsOneWidget);
  });

  // The 3D design on every main screen: at most one object at a time, nothing cut off.
  for (final (dark, language, size, text) in const [
    (false, 'en', Size(400, 900), 1.0),
    (true, 'ar', Size(400, 900), 1.0),
    (true, 'en', Size(320, 640), 2.0),
    (false, 'ar', Size(320, 640), 2.0),
  ]) {
    testWidgets('3D screens $language ${dark ? 'dark' : 'light'} ${size.width.toInt()} text $text', (tester) async {
      tester.platformDispatcher.textScaleFactorTestValue = text;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      final app = ShipTestApp(backend(), session: _session, language: language);
      addTearDown(app.dispose);
      if (dark) app.container.read(themeModeProvider.notifier).set(ThemeMode.dark);
      await app.pump(tester);
      await tester.binding.setSurfaceSize(size);
      await tester.pumpAndSettle();
      expect(find.byType(KBand), findsOneWidget);
      expect(find.byType(KObject), text > 1.5 ? findsNothing : findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
