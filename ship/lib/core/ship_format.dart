// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:intl/intl.dart';

import '../l10n/ship_localizations.dart';

/// Prices as the website writes them (`Intl.NumberFormat('en-GB', { style: 'currency' })`): €12.34, in both languages.
String shipMoney(int minor, String currency) => NumberFormat.currency(
  locale: 'en_GB',
  name: currency.toUpperCase(),
  symbol: currency.toUpperCase() == 'EUR' ? '€' : null,
).format(minor / 100);

/// "2 working days" / "2–4 working days", like `days()` in public/assets/ship.js.
String shipDays(ShipLocalizations t, int min, int max) => min == max ? t.workingDays(min) : t.workingDaysRange(min, max);
