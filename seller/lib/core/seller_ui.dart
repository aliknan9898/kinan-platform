// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:intl/intl.dart' show NumberFormat;
import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../l10n/seller_localizations.dart';

/// `K.brand('Seller Center')`: the Seller Center icon and the KINAN wordmark with "Seller".
class SellerBrand extends StatelessWidget {
  const SellerBrand({super.key});

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final style = TextStyle(
      fontFamily: KinanFonts.display,
      // "البائع" in Arabic: the display font has no Arabic letters.
      fontFamilyFallback: KinanFonts.bodyFallback,
      fontWeight: FontWeight.w700,
      fontSize: 20,
      height: 1.1,
      color: k.ink,
    );
    return Semantics(
      label: SellerLocalizations.of(context).appTitle,
      header: true,
      child: ExcludeSemantics(
        // Shrinks instead of overflowing on narrow bars or with large Arabic glyphs.
        child: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: AlignmentDirectional.centerStart,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: Image.asset('assets/images/icon-seller.png', width: 30, height: 30, fit: BoxFit.cover),
              ),
              const SizedBox(width: 8),
              Text('KINAN', style: style, textDirection: TextDirection.ltr, textScaler: TextScaler.noScaling),
              const SizedBox(width: 6),
              Text(
                SellerLocalizations.of(context).brandSeller,
                style: style.copyWith(color: k.jadeText, fontWeight: KinanFonts.displayFile(FontWeight.w600)),
                textScaler: TextScaler.noScaling,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// `.head`: the page title with an optional action at the end.
class SellerPageHead extends StatelessWidget {
  const SellerPageHead(this.title, {super.key, this.subtitle, this.action});
  final String title;
  final String? subtitle;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final type = KinanType.of(context);
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: AppSpacing.lg, bottom: AppSpacing.md),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: type.h1),
                if (subtitle != null) ...[const SizedBox(height: 4), Text(subtitle!, style: type.body(color: context.k.muted))],
              ],
            ),
          ),
          ?action,
        ],
      ),
    );
  }
}

/// `.banner`: a tinted message panel (shop paused / suspended, approval).
class SellerBanner extends StatelessWidget {
  const SellerBanner({super.key, required this.title, required this.body, this.tone});
  final String title;
  final String body;

  /// Background tint; null = the brand's soft colour.
  final Color? tone;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    return Container(
      margin: const EdgeInsetsDirectional.only(bottom: AppSpacing.md),
      padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: tone == null ? k.jadeSoft : Color.alphaBlend(tone!.withValues(alpha: .11), k.surface),
        borderRadius: AppRadius.lg,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: type.body(weight: FontWeight.w700)),
          const SizedBox(height: 4),
          Text(body, style: type.body(size: 13, color: k.ink2)),
        ],
      ),
    );
  }
}

/// Website `sellerPager`: Previous · Page n / m · Next (only when there is more than one page).
class SellerPager extends StatelessWidget {
  const SellerPager({super.key, required this.page, required this.pages, required this.onPage});
  final int page;
  final int pages;
  final ValueChanged<int> onPage;

  @override
  Widget build(BuildContext context) {
    if (pages <= 1) return const SizedBox.shrink();
    final t = SellerLocalizations.of(context);
    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(vertical: AppSpacing.md),
      child: Row(
        children: [
          _PagerButton(key: const Key('pager.prev'), label: t.previous, onPressed: page > 1 ? () => onPage(page - 1) : null),
          Expanded(
            child: Text(
              t.pageOf(page, pages),
              textAlign: TextAlign.center,
              style: KinanType.of(context).body(size: 13, color: context.k.muted),
            ),
          ),
          _PagerButton(key: const Key('pager.next'), label: t.next, onPressed: page < pages ? () => onPage(page + 1) : null),
        ],
      ),
    );
  }
}

class _PagerButton extends StatelessWidget {
  const _PagerButton({super.key, required this.label, required this.onPressed});
  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => KButton(label: label, onPressed: onPressed, variant: KButtonVariant.ghost, small: true);
}

/// Group whole yuan without converting the amount back into a floating point value.
String yuanText(Money money) {
  final digits = money.amountText.split('.');
  final fraction = digits.last.replaceFirst(RegExp(r'0+$'), '');
  final whole = NumberFormat('#,##0', 'en_US').format(int.parse(digits.first));
  return fraction.isEmpty ? whole : '$whole.$fraction';
}

/// Match the en-US two-decimal seller prices without rounding through a double.
String sellerMoney(Money money) {
  final symbol = NumberFormat.simpleCurrency(locale: 'en_US', name: money.currency).currencySymbol;
  final amount = money.minor.abs();
  final whole = NumberFormat('#,##0', 'en_US').format(amount ~/ 100);
  final fraction = (amount % 100).toString().padLeft(2, '0');
  return "${money.minor < 0 ? '-' : ''}$symbol$whole.$fraction";
}
