// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';
import 'cart_line.dart';

enum DayUnit { businessDays, calendarDays }

/// "7–12 business days": the range the backend configured for the destination, never a number made up in the app.
class DeliveryWindow {
  const DeliveryWindow(this.minDays, this.maxDays, this.unit);
  final int minDays;
  final int maxDays;
  final DayUnit unit;
}

/// A delivered-duty-paid (DDP) shipping estimate for a cart, for guests and signed-in customers alike
/// (`POST /api/v1/checkout/estimate-shipping`).
class DeliveryEstimate {
  const DeliveryEstimate({
    required this.countryCode,
    required this.fee,
    required this.displayFee,
    required this.importFee,
    required this.ddp,
    required this.taxesIncluded,
    this.window,
    this.note,
  });

  final String countryCode;

  /// Shipping in the sale currency, as the order will record it.
  final Money fee;

  /// The same fee in the customer's currency (EUR / GBP / USD) at the shop's rate, for display.
  final Money displayFee;

  /// Import duty / VAT collected at checkout (0 when it is already in the product prices).
  final Money importFee;

  /// True: KINAN collects duties and taxes at checkout, nothing is due on delivery.
  final bool ddp;

  /// True: duty and VAT are already in the product prices.
  final bool taxesIncluded;
  final DeliveryWindow? window;

  /// Backend wording for special cases (e.g. "shipping included for items that ship directly").
  final String? note;
}

abstract interface class DeliveryEstimateRepository {
  /// [currency]: the customer's chosen display currency (EUR / GBP / USD); null → by country.
  Future<DeliveryEstimate> estimate(List<CartLine> lines, {required String countryCode, String? currency});
}
