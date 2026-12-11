// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_stripe/flutter_stripe.dart';

import '../domain/payment.dart';

/// Stripe PaymentSheet: cards, Apple Pay (iOS) and Google Pay (Android) for the order's PaymentIntent.
/// No `returnURL`: payment methods that redirect to a bank page are not offered, so the sheet shows exactly cards,
/// Apple Pay and Google Pay. No customer / saved-card session is opened here.
class StripePaymentSheetGateway implements PaymentSheetGateway {
  @override
  Future<PaymentSheetResult> present(PaymentSheetRequest r) async {
    try {
      Stripe.publishableKey = r.publishableKey;
      Stripe.merchantIdentifier = r.appleMerchantId;
      await Stripe.instance.applySettings();
      await Stripe.instance.initPaymentSheet(
        paymentSheetParameters: SetupPaymentSheetParameters(
          paymentIntentClientSecret: r.clientSecret,
          merchantDisplayName: r.merchantDisplayName,
          applePay: PaymentSheetApplePay(merchantCountryCode: r.merchantCountryCode),
          googlePay: PaymentSheetGooglePay(merchantCountryCode: r.merchantCountryCode, testEnv: r.testMode),
          allowsDelayedPaymentMethods: false,
        ),
      );
      await Stripe.instance.presentPaymentSheet();
      return const PaymentSheetResult(PaymentSheetOutcome.completed);
    } on StripeException catch (e) {
      if (e.error.code == FailureCode.Canceled) return const PaymentSheetResult(PaymentSheetOutcome.cancelled);
      return PaymentSheetResult(PaymentSheetOutcome.failed, message: e.error.localizedMessage);
    } on StripeConfigException {
      return const PaymentSheetResult(PaymentSheetOutcome.failed);
    }
  }
}
