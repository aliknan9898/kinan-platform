// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

// Card payment for PHYSICAL goods (App Store Guideline 3.1.3(e), Google Play payments policy: physical goods are
// exempt from in-app billing). Stripe's PaymentSheet collects the card, Apple Pay or Google Pay; card data never
// touches app code. The app sells physical goods only.

/// The shop's payment switch, from `GET config/public`.
class PaymentSetup {
  const PaymentSetup({required this.enabled, this.publishableKey, this.paused = false});

  /// Stripe is configured on the backend (not demo mode).
  final bool enabled;

  /// Stripe's PUBLIC key (`pk_live_…` / `pk_test_…`). Never a secret key.
  final String? publishableKey;

  /// Checkout paused by the owner (control centre).
  final bool paused;

  bool get testMode => publishableKey?.startsWith('pk_test_') ?? false;

  /// Only a well-formed publishable key is ever handed to the Stripe SDK.
  static bool isPublishableKey(String? k) => k != null && RegExp(r'^pk_(live|test)_[A-Za-z0-9]{10,250}$').hasMatch(k);
}

/// What the backend says about paying one order.
sealed class PaymentStart {
  const PaymentStart();
}

/// The order was already paid (e.g. a webhook arrived first): nothing to show.
class AlreadyPaid extends PaymentStart {
  const AlreadyPaid();
}

/// A Stripe PaymentIntent for exactly the order total; its client secret opens the PaymentSheet.
class PaymentIntentReady extends PaymentStart {
  const PaymentIntentReady(this.clientSecret);
  final String clientSecret;
}

class PaymentSheetRequest {
  const PaymentSheetRequest({
    required this.clientSecret,
    required this.publishableKey,
    required this.testMode,
    this.merchantDisplayName = 'KINAN',
    this.merchantCountryCode = 'GB',
    this.appleMerchantId = 'merchant.shop.kinan.app',
  });

  final String clientSecret;
  final String publishableKey;

  /// Google Pay test environment (test keys only).
  final bool testMode;

  /// Shown on the sheet and in Apple Pay. The legal seller is KINAN COMMERCE LTD (UK company 17613327).
  final String merchantDisplayName;

  /// KINAN COMMERCE LTD is registered in the United Kingdom.
  final String merchantCountryCode;

  /// Apple Pay merchant ID (Apple Developer → Identifiers → Merchant IDs); must match Runner.entitlements.
  final String appleMerchantId;
}

enum PaymentSheetOutcome { completed, cancelled, failed }

class PaymentSheetResult {
  const PaymentSheetResult(this.outcome, {this.message});
  final PaymentSheetOutcome outcome;

  /// Stripe's localized, customer-facing message for a failure.
  final String? message;
}

/// The native payment UI (Stripe PaymentSheet). An interface so tests never touch the SDK.
abstract interface class PaymentSheetGateway {
  Future<PaymentSheetResult> present(PaymentSheetRequest request);
}

abstract interface class PaymentRepository {
  Future<PaymentSetup> setup();

  /// `POST buyer/orders/:id/card-payment`. The backend reuses the order's PaymentIntent when it can.
  Future<PaymentStart> start(String orderId, {required String idempotencyKey});

  /// `POST buyer/orders/:id/confirm-card`: asks the backend to check the PaymentIntent with Stripe now (the webhook
  /// does the same later). Returns the order status (`paid`, `pending_payment`, …).
  Future<String> confirm(String orderId);
}

sealed class PayOutcome {
  const PayOutcome();
}

class Paid extends PayOutcome {
  const Paid();
}

/// The customer closed the sheet; the order stays unpaid and can be paid later.
class PayCancelled extends PayOutcome {
  const PayCancelled();
}

class PayFailed extends PayOutcome {
  const PayFailed([this.message]);
  final String? message;
}

/// Stripe accepted the payment, the backend has not recorded it yet (the webhook will). Show "processing".
class PayProcessing extends PayOutcome {
  const PayProcessing();
}

/// Card payments are off (demo mode, paused, or no publishable key).
class PayUnavailable extends PayOutcome {
  const PayUnavailable();
}

/// Pays one existing order. Never repeats a payment by itself: a retry is the customer's action and reuses the same
/// idempotency key ([PayOrderService.pay]'s `attemptKey`), so the backend returns the same PaymentIntent.
class PayOrderService {
  PayOrderService({required this._repo, required this._sheet});
  final PaymentRepository _repo;
  final PaymentSheetGateway _sheet;

  Future<PayOutcome> pay(String orderId, {required String attemptKey}) async {
    final setup = await _repo.setup();
    if (!setup.enabled || setup.paused || !PaymentSetup.isPublishableKey(setup.publishableKey)) return const PayUnavailable();
    final start = await _repo.start(orderId, idempotencyKey: attemptKey);
    if (start is AlreadyPaid) return const Paid();
    final intent = start as PaymentIntentReady;
    final result = await _sheet.present(
      PaymentSheetRequest(clientSecret: intent.clientSecret, publishableKey: setup.publishableKey!, testMode: setup.testMode),
    );
    switch (result.outcome) {
      case PaymentSheetOutcome.cancelled:
        return const PayCancelled();
      case PaymentSheetOutcome.failed:
        return PayFailed(result.message);
      case PaymentSheetOutcome.completed:
        try {
          return await _repo.confirm(orderId) == 'paid' ? const Paid() : const PayProcessing();
        } catch (_) {
          // The money moved at Stripe; only our confirmation call failed. The webhook marks the order paid.
          return const PayProcessing();
        }
    }
  }
}
