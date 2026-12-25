// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:intl/intl.dart' show NumberFormat;
import 'package:material_ui/material_ui.dart';

import '../../l10n/app_localizations.dart';
import '../error/api_exception.dart';
import '../money/money.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import '../theme/kinan_tokens.g.dart';
import 'kinan_icons.dart';
import 'kinan_ui.dart';

/// Shared building blocks for every screen: loading, error and empty states, prices, the DDP trust badge.

/// "€49.00" / "£1,250.00" — symbol first, Latin digits, in both languages.
String formatMoney(Money m) => NumberFormat.simpleCurrency(locale: 'en', name: m.currency).format(m.minor / 100);

String errorText(AppLocalizations t, Object? error) =>
    localizedError(t.errorNetwork, t.errorGeneric, error, arabic: t.localeName.startsWith('ar'));

/// Customer-facing text for any error: the backend's message when it has one, else a localized fallback.
String localizedError(String network, String generic, Object? error, {bool arabic = false}) {
  if (error is ApiException) {
    if (error.kind == ApiErrorKind.network || error.kind == ApiErrorKind.timeout) return network;
    final ar = error.messageAr;
    if (arabic && error.statusCode != null && ar != null && ar.trim().isNotEmpty) return ar; // owner's maintenance / pause notice
    final m = error.message;
    // Only a message the backend wrote for the customer (an HTTP answer), never a transport or parsing detail.
    if (error.statusCode != null && m != null && m.trim().isNotEmpty && error.code != 'BAD_RESPONSE') return m;
  }
  return generic;
}

/// Loading: the platform's native activity indicator (iOS spinner / Android circular), in jade.
class LoadingView extends StatelessWidget {
  const LoadingView({super.key});

  @override
  Widget build(BuildContext context) =>
      Center(child: CircularProgressIndicator.adaptive(valueColor: AlwaysStoppedAnimation(context.k.jadeText)));
}

/// `.empty` state with an icon, a message and an optional ghost button (website: "Back to shop", "Try again"…).
class MessageView extends StatelessWidget {
  const MessageView({
    super.key,
    this.icon,
    this.art,
    required this.message,
    this.title,
    this.actionLabel,
    this.onAction,
    this.primaryAction = false,
  }) : assert(icon != null || art != null, 'a message shows an icon or a 3D object');
  final IconData? icon;

  /// The 3D object of this message (takes the icon's place).
  final KArt? art;
  final String message;
  final String? title;
  final String? actionLabel;
  final VoidCallback? onAction;
  final bool primaryAction;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final t = KinanType.of(context);
    final label = actionLabel;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.symmetric(horizontal: 16, vertical: 48),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (art != null) KObject(art!) else Icon(icon, size: 40, color: k.muted.withValues(alpha: .7)),
            SizedBox(height: art != null ? 14 : 10),
            if (title != null) ...[Text(title!, textAlign: TextAlign.center, style: t.h3), const SizedBox(height: 10)],
            Text(
              message,
              textAlign: TextAlign.center,
              style: title == null ? t.body(color: k.ink) : t.body(color: k.muted),
            ),
            if (label != null) ...[
              const SizedBox(height: 10),
              KButton(label: label, onPressed: onAction, variant: primaryAction ? KButtonVariant.primary : KButtonVariant.ghost),
            ],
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
    final t = lookupAppLocalizations(Localizations.localeOf(context));
    return MessageView(
      art: isOffline(error) ? KArt.offline : KArt.support,
      message: errorText(t, error),
      actionLabel: t.retry,
      onAction: onRetry,
      primaryAction: true,
    );
  }
}

/// True when the phone could not reach the server (no connection or no answer in time).
bool isOffline(Object? error) => error is ApiException && (error.kind == ApiErrorKind.network || error.kind == ApiErrorKind.timeout);

/// True when the server refused the request for lack of access (HTTP 403).
bool isForbidden(Object? error) => error is ApiException && error.kind == ApiErrorKind.forbidden;

/// Staff "No access" state (design system: neutral gray shield, never green, plain words, a way back) for a section
/// the employee was not granted — shown for a hidden section reached by a deep link and for any 403 answer.
class NoAccessView extends StatelessWidget {
  const NoAccessView({super.key, this.onBack});

  /// Back to a section the employee can open (usually their first granted one).
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    final t = lookupAppLocalizations(Localizations.localeOf(context));
    final gray = k.dark ? KinanDarkTokens.permissionNoAccess : KinanLightTokens.permissionNoAccess;
    final grayInk = k.dark ? KinanDarkTokens.permissionNoAccessInk : KinanLightTokens.permissionNoAccessInk;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.symmetric(horizontal: 24, vertical: 48),
        child: Semantics(
          container: true,
          liveRegion: true,
          child: Column(
            key: const Key('state.noAccess'),
            mainAxisSize: MainAxisSize.min,
            children: [
              DecoratedBox(
                decoration: BoxDecoration(color: gray, shape: BoxShape.circle),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Icon(Icons.shield_outlined, size: 36, color: grayInk),
                ),
              ),
              const SizedBox(height: 16),
              Text(t.noAccessTitle, textAlign: TextAlign.center, style: type.h3),
              const SizedBox(height: 8),
              Text(
                t.noAccessBody,
                textAlign: TextAlign.center,
                style: type.body(color: k.muted),
              ),
              if (onBack != null) ...[
                const SizedBox(height: 20),
                KButton(key: const Key('noAccess.back'), label: t.noAccessBack, onPressed: onBack, variant: KButtonVariant.primary),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// A price as text (cart lines, totals): ink, tabular figures, kept left-to-right inside Arabic, with an optional
/// struck-through former price (`<s class="muted">`).
class PriceText extends StatelessWidget {
  const PriceText(this.price, {super.key, this.was, this.style});
  final Money price;
  final Money? was;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final t = KinanType.of(context);
    final main = Text(
      formatMoney(price),
      textDirection: TextDirection.ltr,
      style: (style ?? t.body(weight: FontWeight.w600)).copyWith(
        color: style?.color ?? k.ink,
        fontFeatures: const [FontFeature.tabularFigures()],
      ),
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
          style: t.body(size: 13, color: k.muted).copyWith(decoration: TextDecoration.lineThrough),
        ),
      ],
    );
  }
}

/// DDP badge (design tokens `ddp`): solid marigold with graphite ink (9.09:1), "DDP · Duties included". Shown on
/// product cards, the product page, the cart and checkout. [soft] is the quieter variant for long rows.
class DdpBadge extends StatelessWidget {
  const DdpBadge({super.key, this.compact = false, this.soft = false});
  final bool compact;
  final bool soft;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final ar = Localizations.localeOf(context).languageCode == 'ar';
    final bg = soft ? k.marigoldSoft : KinanDdp.badgeBg;
    final ink = soft ? k.marigoldText : KinanDdp.badgeInk;
    return Semantics(
      label: ar ? KinanDdp.messageAr : KinanDdp.messageEn,
      excludeSemantics: true,
      child: Container(
        key: const Key('ddp.badge'),
        padding: EdgeInsetsDirectional.symmetric(horizontal: compact ? 6 : 8, vertical: compact ? 2 : 3),
        decoration: BoxDecoration(color: bg, borderRadius: AppRadius.sm),
        child: Text(
          ar ? KinanDdp.labelAr : KinanDdp.labelEn,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: KinanType.of(context).body(size: compact ? 11 : 12, weight: FontWeight.w700, color: ink, height: 1.25),
        ),
      ),
    );
  }
}

/// The full DDP promise ("Delivered Duty Paid (DDP): duties and taxes are included — no fees on delivery."), for the
/// cart and checkout summaries.
class DdpNote extends StatelessWidget {
  const DdpNote({super.key});

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final ar = Localizations.localeOf(context).languageCode == 'ar';
    return Container(
      key: const Key('ddp.note'),
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(color: k.marigoldSoft, borderRadius: AppRadius.md),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.verified_user_outlined, size: 18, color: k.marigoldText),
          const SizedBox(width: 8),
          Expanded(
            child: Text(ar ? KinanDdp.messageAr : KinanDdp.messageEn, style: KinanType.of(context).body(size: 13, color: k.marigoldText)),
          ),
        ],
      ),
    );
  }
}

/// Network image on the website's `--chip` placeholder, decoded at the size it is shown (memory) and cached by the
/// engine's image cache; `.noimg` box icon when missing.
/// The URL an image is loaded from, or null when it must not be loaded: https only (plain http only for a backend on
/// this computer, like the dev flavor's API). Supplier CDNs get a resized copy, like the website's `K.sized()`.
String? imageUrlFor(String? url, [int? width]) {
  if (url == null) return null;
  final uri = Uri.tryParse(url);
  if (uri == null || uri.host.isEmpty) return null;
  const local = {'localhost', '127.0.0.1', '10.0.2.2'};
  if (uri.scheme != 'https' && !(uri.scheme == 'http' && local.contains(uri.host))) return null;
  if (width == null || uri.scheme != 'https') return url;
  final w = width <= 350 ? 350 : (width <= 750 ? 750 : 1200);
  final h = uri.host;
  if (RegExp(r'(^|\.)(alicdn\.com|aliexpress-media\.com)$').hasMatch(h) &&
      RegExp(r'\.(jpe?g|png|webp)$', caseSensitive: false).hasMatch(uri.path)) {
    return '${url}_${w}x${w}q75.jpg_.webp';
  }
  if (RegExp(r'(^|\.)cjdropshipping\.com$').hasMatch(h) && !url.contains('?')) {
    return '$url?x-oss-process=image/resize,w_$w,m_lfit/format,webp/quality,q_80';
  }
  return url;
}

class NetImage extends StatelessWidget {
  const NetImage(this.url, {super.key, this.fit = BoxFit.cover, this.label, this.decodeWidth, this.background});
  final String? url;
  final BoxFit fit;
  final String? label;

  /// Logical width the image is shown at; decoded at device pixels for that width (default: full size).
  final double? decodeWidth;
  final Color? background;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final placeholder = ColoredBox(
      color: background ?? k.chip,
      child: Center(child: KIcon(KinanIcon.box, size: 40, color: k.muted.withValues(alpha: .5))),
    );
    final dpr = MediaQuery.devicePixelRatioOf(context);
    // A cover-fitted photo is cropped: a landscape photo shows only its middle, so decode it wider than the box.
    final decodePx = decodeWidth == null ? null : (decodeWidth! * dpr * (fit == BoxFit.cover ? 2 : 1)).round();
    final u = imageUrlFor(url, decodePx);
    if (u == null) return placeholder;
    return ColoredBox(
      color: background ?? k.chip,
      child: Image.network(
        u,
        fit: fit,
        semanticLabel: label,
        excludeFromSemantics: label == null,
        cacheWidth: decodePx,
        gaplessPlayback: true,
        frameBuilder: (_, child, frame, sync) => sync || frame != null ? child : const SizedBox.expand(),
        errorBuilder: (_, _, _) => placeholder,
      ),
    );
  }
}

/// `.qty`: − value + in a 1px line box, radius 10, 40×40 buttons (48 touch area).
class QuantityStepper extends StatelessWidget {
  const QuantityStepper({super.key, required this.value, required this.onChanged, this.min = 1, this.max = 99});
  final int value;
  final int min;
  final int max;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    final t = lookupAppLocalizations(Localizations.localeOf(context));
    final k = context.k;
    Widget b(String glyph, String tip, VoidCallback? on) => Semantics(
      button: true,
      label: tip,
      enabled: on != null,
      child: InkWell(
        onTap: on,
        borderRadius: AppRadius.md,
        child: SizedBox.square(
          dimension: 40,
          child: Center(
            child: Text(
              glyph,
              style: TextStyle(fontSize: 18, color: on == null ? k.muted.withValues(alpha: .5) : k.ink),
              textScaler: TextScaler.noScaling,
            ),
          ),
        ),
      ),
    );
    // Website size (132×40) whenever it fits; on a narrow cart line (small phones, large text) it scales down
    // instead of overflowing.
    return FittedBox(
      fit: BoxFit.scaleDown,
      alignment: AlignmentDirectional.centerStart,
      child: DecoratedBox(
        decoration: BoxDecoration(
          border: Border.all(color: k.line),
          borderRadius: AppRadius.md,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            b('−', t.qtyLess, value > min ? () => onChanged(value - 1) : null),
            SizedBox(
              width: 52,
              child: Text('$value', textAlign: TextAlign.center, style: KinanType.of(context).body()),
            ),
            b('+', t.qtyMore, value < max ? () => onChanged(value + 1) : null),
          ],
        ),
      ),
    );
  }
}

/// One step of [KTrackingTimeline].
typedef TimelineStep = ({String label, bool reached, String? when});

/// Horizontal tracking timeline (4 marketplace stages, or the 4 of the Ship parcel lifecycle): a filled jade check for every
/// reached step, an outlined circle for the rest, joined by a line that is solid up to the current step. Status is
/// never colour alone: reached steps also carry the check icon and a semantics label.
class KTrackingTimeline extends StatelessWidget {
  const KTrackingTimeline({super.key, required this.steps, this.doneLabel = '✓'});
  final List<TimelineStep> steps;

  /// Read out after a reached step's name (e.g. "done" / "تم").
  final String doneLabel;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    final last = steps.lastIndexWhere((s) => s.reached);
    Widget line(bool on, bool shown) => Expanded(child: shown ? Container(height: 2, color: on ? k.jade : k.line) : const SizedBox());
    return Row(
      key: const Key('tracking.timeline'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final (i, s) in steps.indexed)
          Expanded(
            child: Semantics(
              label: [s.reached ? '${s.label}, $doneLabel' : s.label, ?s.when].join(', '),
              excludeSemantics: true,
              child: Column(
                children: [
                  Row(
                    children: [
                      line(i <= last, i > 0),
                      Container(
                        key: Key('tracking.step.$i${s.reached ? '.done' : ''}${i == last ? '.current' : ''}'),
                        width: 24,
                        height: 24,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: s.reached ? k.jade : Colors.transparent,
                          border: Border.all(color: s.reached ? k.jade : k.lineControl, width: 1.75),
                        ),
                        child: s.reached ? Icon(Icons.check_rounded, size: 16, color: k.jadeInk) : null,
                      ),
                      line(i < last, i < steps.length - 1),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Padding(
                    padding: const EdgeInsetsDirectional.symmetric(horizontal: 2),
                    child: Text(
                      s.label,
                      textAlign: TextAlign.center,
                      style: type.body(
                        size: 12.5,
                        weight: i == last ? FontWeight.w700 : FontWeight.w500,
                        color: s.reached ? k.ink : k.muted,
                      ),
                    ),
                  ),
                  if (s.when != null)
                    Text(
                      s.when!,
                      textAlign: TextAlign.center,
                      style: type.body(size: 12, color: k.muted).copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
                    ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
