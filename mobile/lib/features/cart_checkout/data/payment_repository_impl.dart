// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/network/kinan_api_client.dart';
import '../domain/payment.dart';

class PaymentRepositoryImpl implements PaymentRepository {
  PaymentRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<PaymentSetup> setup() => _api.getObject(
    KinanPaths.configPublic,
    (r) => PaymentSetup(
      enabled: r.strOrNull('payments') == 'stripe',
      publishableKey: r.strOrNull('stripe_publishable_key'),
      paused: r.flag('payments_paused'),
    ),
  );

  @override
  Future<PaymentStart> start(String orderId, {required String idempotencyKey}) => _api.postObject(
    KinanPaths.cardPayment(orderId),
    const <String, dynamic>{},
    (r) => r.flag('paid') ? const AlreadyPaid() : PaymentIntentReady(r.str('client_secret')),
    idempotencyKey: idempotencyKey,
  );

  @override
  Future<String> confirm(String orderId) =>
      _api.postObject(KinanPaths.confirmCard(orderId), const <String, dynamic>{}, (r) => r.str('status'));
}
