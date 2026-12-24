// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:intl/intl.dart';

/// `date()` in warehouse.html: short date and time, Western digits in both languages.
String shortDateTime(DateTime? at) => at == null ? '—' : DateFormat('dd/MM/yyyy, HH:mm', 'en').format(at.toLocal());

/// The last 8 characters of an id: how staff read orders.
String shortRef(String id) => id.length <= 8 ? id : id.substring(id.length - 8);

/// Arabic keyboards type ٠١٢٣ and ۰۱۲۳: read them as 0123.
String westernDigits(String s) => s
    .replaceAllMapped(RegExp('[٠-٩۰-۹]'), (m) {
      final c = m[0]!.codeUnitAt(0);
      return '${c >= 0x06F0 ? c - 0x06F0 : c - 0x0660}';
    })
    .replaceAll('٫', '.');

/// Whole numbers (weight, box sides); typed Arabic digits become Western ones.
class WholeNumberFormatter extends TextInputFormatter {
  const WholeNumberFormatter();
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    final text = westernDigits(newValue.text);
    return RegExp(r'^\d{0,6}$').hasMatch(text) ? newValue.copyWith(text: text) : oldValue;
  }
}

/// An amount with up to two decimals.
class AmountFormatter extends TextInputFormatter {
  const AmountFormatter();
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    final text = westernDigits(newValue.text).replaceAll(',', '.');
    return RegExp(r'^\d{0,7}(\.\d{0,2})?$').hasMatch(text) ? newValue.copyWith(text: text) : oldValue;
  }
}
