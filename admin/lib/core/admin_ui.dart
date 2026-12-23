// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:material_ui/material_ui.dart';

import '../l10n/admin_localizations.dart';

/// The graphite Kinan bag + "KINAN Admin", left to right in Arabic too (like the other apps' brands).
class AdminBrand extends StatelessWidget {
  const AdminBrand({super.key});

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final style = TextStyle(
      fontFamily: KinanFonts.display,
      fontFamilyFallback: KinanFonts.bodyFallback,
      fontWeight: FontWeight.w700,
      fontSize: 20,
      height: 1.1,
      color: k.ink,
    );
    return Semantics(
      label: AdminLocalizations.of(context).appTitle,
      header: true,
      child: ExcludeSemantics(
        child: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: AlignmentDirectional.centerStart,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            textDirection: TextDirection.ltr,
            children: [
              ClipRRect(borderRadius: BorderRadius.circular(8), child: Image.asset('assets/images/logo-admin.png', width: 32, height: 32)),
              const SizedBox(width: 8),
              Text('KINAN', style: style, textScaler: TextScaler.noScaling),
              const SizedBox(width: 6),
              Text(
                'Admin',
                style: style.copyWith(color: k.muted),
                textScaler: TextScaler.noScaling,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Amounts: Western digits, the currency symbol, always left to right (`<bdi dir="ltr">` on the website).
String adminMoney(num amount, String currency) {
  final symbol = switch (currency.toUpperCase()) {
    'GBP' => '£',
    'EUR' => '€',
    'USD' => r'$',
    final c => '$c ',
  };
  final fixed = amount.abs().toStringAsFixed(2);
  final parts = fixed.split('.');
  final whole = parts.first.replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ',');
  return '\u2066${amount < 0 ? '-' : ''}$symbol$whole.${parts.last}\u2069';
}
