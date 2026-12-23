// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/error/api_exception.dart';
import 'package:kinan_shop/features/cart_checkout/data/payment_repository_impl.dart';
import 'package:kinan_shop/features/cart_checkout/domain/payment.dart';

import '../../support/api_fixture.dart';
import '../../support/fake_http.dart';

class FakeSheet implements PaymentSheetGateway {
  FakeSheet(this.result);
  final PaymentSheetResult result;
  final shown = <PaymentSheetRequest>[];
  @override
  Future<PaymentSheetResult> present(PaymentSheetRequest request) async {
    shown.add(request);
    return result;
  }
}

const pk = 'pk_test_51AbCdEfGhIjKlMnOp';

/// Backend fake: config/public, card-payment, confirm-card.
FakeAdapter backend({
  String payments = 'stripe',
  String? key = pk,
  bool paused = false,
  Object? card,
  String status = 'paid',
  bool confirmFails = false,
}) => FakeAdapter((o, _) {
  switch (o.uri.path) {
    case '/api/config/public':
      return json(200, {'payments': payments, 'stripe_publishable_key': key, 'payments_paused': paused});
    case '/api/buyer/orders/o1/card-payment':
      return json(200, card ?? {'client_secret': 'pi_123_secret_456'});
    case '/api/buyer/orders/o1/confirm-card':
      return confirmFails ? json(502, {'error': 'down'}) : json(200, {'id': 'o1', 'status': status});
  }
  return json(404, {'error': 'nope'});
});

void main() {
  Future<(PayOutcome, FakeAdapter, FakeSheet)> run(FakeAdapter a, PaymentSheetResult r) async {
    final sheet = FakeSheet(r);
    final out = await PayOrderService(
      repo: PaymentRepositoryImpl(kinanClient(a, token: 'tok')),
      sheet: sheet,
    ).pay('o1', attemptKey: 'attempt-7');
    return (out, a, sheet);
  }

  const done = PaymentSheetResult(PaymentSheetOutcome.completed);

  test('card / Apple Pay / Google Pay sheet for the order PaymentIntent, then the backend confirms it', () async {
    final (out, a, sheet) = await run(backend(), done);
    expect(out, isA<Paid>());
    final req = sheet.shown.single;
    expect(req.clientSecret, 'pi_123_secret_456');
    expect(req.publishableKey, pk);
    expect(req.testMode, isTrue, reason: 'pk_test → Google Pay test environment');
    expect((req.merchantCountryCode, req.appleMerchantId), ('GB', 'merchant.shop.kinan.app'));
    expect(a.to('/api/buyer/orders/o1/card-payment').single.headers['Idempotency-Key'], 'attempt-7');
    expect(a.to('/api/buyer/orders/o1/confirm-card'), hasLength(1));
    expect(a.calls.any((c) => c.path.contains('wallet')), isFalse);
  });

  test('payments off: demo mode, paused, missing or non-publishable key → unavailable, nothing shown or charged', () async {
    for (final a in [
      backend(payments: 'demo'),
      backend(paused: true),
      backend(key: null),
      backend(key: 'sk_live_51AbCdEfGhIjKlMnOp'),
      backend(key: 'rk_live_x'),
    ]) {
      final (out, _, sheet) = await run(a, done);
      expect(out, isA<PayUnavailable>());
      expect(sheet.shown, isEmpty);
      expect(a.to('/api/buyer/orders/o1/card-payment'), isEmpty);
    }
  });

  test('already paid (webhook first), cancelled, failed, processing', () async {
    var (out, _, sheet) = await run(backend(card: {'paid': true}), done);
    expect(out, isA<Paid>());
    expect(sheet.shown, isEmpty);

    (out, _, _) = await run(backend(), const PaymentSheetResult(PaymentSheetOutcome.cancelled));
    expect(out, isA<PayCancelled>());

    final FakeAdapter a;
    (out, a, _) = await run(backend(), const PaymentSheetResult(PaymentSheetOutcome.failed, message: 'Your card was declined.'));
    expect((out as PayFailed).message, 'Your card was declined.');
    expect(a.to('/api/buyer/orders/o1/confirm-card'), isEmpty);

    (out, _, _) = await run(backend(status: 'pending_payment'), done);
    expect(out, isA<PayProcessing>());
    (out, _, _) = await run(backend(confirmFails: true), done);
    expect(out, isA<PayProcessing>(), reason: 'money moved at Stripe; the webhook records it');
  });

  test('a backend refusal to start the payment surfaces as ApiException (e.g. order already cancelled)', () async {
    final a = FakeAdapter(
      (o, _) => o.uri.path == '/api/config/public'
          ? json(200, {'payments': 'stripe', 'stripe_publishable_key': pk})
          : json(409, {'error': 'This order is already paid'}),
    );
    await expectLater(run(a, done), throwsA(isA<ApiException>().having((e) => e.kind, 'kind', ApiErrorKind.conflict)));
  });

  test('publishable key format', () {
    expect(PaymentSetup.isPublishableKey(pk), isTrue);
    expect(PaymentSetup.isPublishableKey('pk_live_51AbCdEfGhIjKlMnOp'), isTrue);
    for (final k in [null, '', 'sk_test_51AbCdEfGhIjKlMnOp', 'pk_test_', 'pk_test_abc def ghij']) {
      expect(PaymentSetup.isPublishableKey(k), isFalse, reason: '$k');
    }
  });
}
