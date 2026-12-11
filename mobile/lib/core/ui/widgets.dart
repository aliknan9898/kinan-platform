// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:intl/intl.dart' show NumberFormat;
import 'package:material_ui/material_ui.dart';

import '../../l10n/app_localizations.dart';
import '../error/api_exception.dart';
import '../money/money.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

/// Shared building blocks for every screen: loading, error and empty states, prices, the DDP trust badge.

/// "€49.00" / "£1,250.00" — symbol first, Latin digits, in both languages.
String formatMoney(Money m) => NumberFormat.simpleCurrency(locale: 'en', name: m.currency).format(m.minor / 100);

/// Customer-facing text for any error: the backend's message when it has one, else a localized fallback.
String errorText(AppLocalizations t, Object? error) {
  if (error is ApiException) {
    if (error.kind == ApiErrorKind.network || error.kind == ApiErrorKind.timeout) return t.errorNetwork;
    final m = error.message;
    // Only a message the backend wrote for the customer (an HTTP answer), never a transport or parsing detail.
    if (error.statusCode != null && m != null && m.trim().isNotEmpty && error.code != 'BAD_RESPONSE') return m;
  }
  return t.errorGeneric;
}

class LoadingView extends StatelessWidget {
  const LoadingView({super.key});

  @override
  Widget build(BuildContext context) => const Center(child: CircularProgressIndicator());
}

class MessageView extends StatelessWidget {
  const MessageView({super.key, required this.icon, required this.message, this.actionLabel, this.onAction});
  final IconData icon;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final label = actionLabel;
    return Center(
      child: Padding(
        padding: const EdgeInsetsDirectional.all(AppSpacing.xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 48, color: KinanColors.of(context).textMuted),
            const SizedBox(height: AppSpacing.md),
            Text(message, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodyLarge),
            if (label != null) ...[const SizedBox(height: AppSpacing.lg), OutlinedButton(onPressed: onAction, child: Text(label))],
          ],
        ),
      ),
    );
  }
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.error, required this.onRetry});
  final Object? error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return MessageView(icon: Icons.cloud_off_outlined, message: errorText(t, error), actionLabel: t.retry, onAction: onRetry);
  }
}

/// A price, kept left-to-right inside Arabic text, with an optional struck-through former price.
class PriceText extends StatelessWidget {
  const PriceText(this.price, {super.key, this.was, this.style});
  final Money price;
  final Money? was;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final main = Text(
      formatMoney(price),
      textDirection: TextDirection.ltr,
      style: (style ?? theme.textTheme.titleMedium)?.copyWith(fontWeight: FontWeight.w600, color: AppColors.navy),
    );
    final w = was;
    if (w == null || w.currency != price.currency || w.minor <= price.minor) return main;
    return Wrap(
      spacing: AppSpacing.sm,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        main,
        Text(
          formatMoney(w),
          textDirection: TextDirection.ltr,
          style: theme.textTheme.bodySmall?.copyWith(color: AppColors.textMuted, decoration: TextDecoration.lineThrough),
        ),
      ],
    );
  }
}

/// "Duties & taxes included" pill shown wherever a DDP price is shown.
class DdpBadge extends StatelessWidget {
  const DdpBadge({super.key, this.compact = false});
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final c = KinanColors.of(context);
    final t = AppLocalizations.of(context);
    final style = Theme.of(context).textTheme.labelSmall?.copyWith(color: c.ddpForeground, fontWeight: FontWeight.w600);
    return Container(
      padding: EdgeInsetsDirectional.symmetric(horizontal: compact ? 6 : 10, vertical: compact ? 2 : 4),
      decoration: BoxDecoration(color: c.ddpBackground, borderRadius: BorderRadius.circular(999)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.verified, size: compact ? 12 : 16, color: c.ddpIcon),
          const SizedBox(width: AppSpacing.xs),
          Flexible(
            child: Text(t.ddpIncluded, maxLines: 1, overflow: TextOverflow.ellipsis, style: style),
          ),
        ],
      ),
    );
  }
}

/// Network image with a neutral placeholder; never blocks layout.
class NetImage extends StatelessWidget {
  const NetImage(this.url, {super.key, this.fit = BoxFit.cover, this.label});
  final String? url;
  final BoxFit fit;
  final String? label;

  @override
  Widget build(BuildContext context) {
    const placeholder = ColoredBox(
      color: AppColors.background,
      child: Center(child: Icon(Icons.image_outlined, color: AppColors.disabled)),
    );
    final u = url;
    if (u == null || !u.startsWith('https://')) return placeholder;
    return Image.network(u, fit: fit, semanticLabel: label, errorBuilder: (_, _, _) => placeholder);
  }
}

/// − qty + control, 48dp targets.
class QuantityStepper extends StatelessWidget {
  const QuantityStepper({super.key, required this.value, required this.onChanged, this.min = 1, this.max = 99});
  final int value;
  final int min;
  final int max;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        border: Border.all(color: AppColors.border),
        borderRadius: AppRadius.control,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton(tooltip: t.qtyLess, icon: const Icon(Icons.remove), onPressed: value > min ? () => onChanged(value - 1) : null),
          SizedBox(width: 32, child: Text('$value', textAlign: TextAlign.center)),
          IconButton(tooltip: t.qtyMore, icon: const Icon(Icons.add), onPressed: value < max ? () => onChanged(value + 1) : null),
        ],
      ),
    );
  }
}
