// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import 'kinan_3d.dart';
import 'kinan_actions.dart';
import 'kinan_icons.dart';
import 'widgets.dart' show imageUrlFor;

export 'kinan_3d.dart';

/// Native counterparts of the website's CSS components (`public/assets/kinan.css`, `public/shop.html` <style>).
/// Each widget names the class it reproduces; sizes, radii and colours are the CSS values.

// ───────────────────────────── .tag — the marigold price tag (Kinan's signature) ─────────────────────────────

/// `.tag` / `.tag.lg`: marigold label with an arrow notch on the start side (end side in Arabic, as `html[dir=rtl] .tag`).
class PriceTag extends StatelessWidget {
  const PriceTag(this.text, {super.key, this.large = false, this.small});
  final String text;
  final bool large;

  /// The `<small>` part (e.g. currency note) at 70 % size, 80 % opacity.
  final String? small;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final notch = large ? 12.0 : 8.0;
    final size = large ? 24.0 : 15.0;
    // `padding: 3px 10px 3px 16px` (lg: 6px 16px 6px 24px); the notch side gets the larger inset.
    final padding = large ? const EdgeInsetsDirectional.fromSTEB(24, 6, 16, 6) : const EdgeInsetsDirectional.fromSTEB(16, 3, 10, 3);
    final style = TextStyle(
      fontFamily: KinanFonts.display,
      fontFamilyFallback: KinanFonts.bodyFallback,
      fontWeight: FontWeight.w700,
      fontSize: size,
      height: 1.15,
      color: k.marigoldInk,
      fontFeatures: const [FontFeature.tabularFigures()],
    );
    return ClipPath(
      clipper: _TagClipper(notch: notch, rtl: rtl),
      child: Container(
        padding: padding,
        decoration: BoxDecoration(
          color: k.marigold,
          // `border-radius: 4px 6px 6px 4px` (RTL: `6px 4px 4px 6px`).
          borderRadius: rtl
              ? const BorderRadius.horizontal(left: Radius.circular(6), right: Radius.circular(4))
              : const BorderRadius.horizontal(left: Radius.circular(4), right: Radius.circular(6)),
        ),
        child: Text.rich(
          TextSpan(
            text: text,
            children: [
              if (small != null)
                TextSpan(
                  text: ' ${small!}',
                  style: style.copyWith(fontWeight: FontWeight.w500, fontSize: size * .7, color: k.marigoldInk.withValues(alpha: .8)),
                ),
            ],
          ),
          // Prices stay left-to-right inside Arabic text (`<bdi dir="ltr">` on the website).
          textDirection: TextDirection.ltr,
          style: style,
          textScaler: MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.6),
        ),
      ),
    );
  }
}

class _TagClipper extends CustomClipper<Path> {
  const _TagClipper({required this.notch, required this.rtl});
  final double notch;
  final bool rtl;

  @override
  Path getClip(Size s) {
    // LTR: polygon(8px 0, 100% 0, 100% 100%, 8px 100%, 0 50%); RTL mirrors it.
    if (!rtl) {
      return Path()
        ..moveTo(notch, 0)
        ..lineTo(s.width, 0)
        ..lineTo(s.width, s.height)
        ..lineTo(notch, s.height)
        ..lineTo(0, s.height / 2)
        ..close();
    }
    return Path()
      ..moveTo(0, 0)
      ..lineTo(s.width - notch, 0)
      ..lineTo(s.width, s.height / 2)
      ..lineTo(s.width - notch, s.height)
      ..lineTo(0, s.height)
      ..close();
  }

  @override
  bool shouldReclip(_TagClipper old) => old.notch != notch || old.rtl != rtl;
}

// ───────────────────────────── .panel ─────────────────────────────

/// `.panel`: surface, 1px line border, radius 16, padding 18.
class KPanel extends StatelessWidget {
  const KPanel({
    super.key,
    required this.child,
    this.padding = const EdgeInsetsDirectional.all(AppSpacing.panel),
    this.onTap,
    this.color,
    this.borderColor,
  });
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  final Color? color;
  final Color? borderColor;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final box = Container(
      padding: padding,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: color ?? k.surface,
        border: Border.all(color: borderColor ?? k.line),
        borderRadius: AppRadius.lg,
        boxShadow: color == null ? k.raised : null,
      ),
      child: child,
    );
    if (onTap == null) return box;
    return Material(
      color: Colors.transparent,
      borderRadius: AppRadius.lg,
      child: InkWell(borderRadius: AppRadius.lg, onTap: onTap, child: box),
    );
  }
}

// ───────────────────────────── .btn ─────────────────────────────

/// Google's own mark, unchanged, on every "Continue with Google".
const _googleLogo =
    '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

enum KButtonVariant {
  /// `.btn`: jade background, jade-ink text.
  primary,

  /// `.btn.ghost`: surface, ink text, line border.
  ghost,

  /// `.btn.quiet`: chip background, ink text.
  quiet,

  /// `.btn.danger`: surface, bad text, bad-tinted border.
  danger,

  /// `.btn.gbtn` (Continue with Google): white, #1f1f1f text, #dadce0 border — also in dark mode, as on the website.
  google,

  /// `.btn.gold`: the one most important action on a brand band.
  gold,
}

/// `.btn` and its modifiers: 600 14px body font, padding 10×16, min-height [KinanTouch.min] (48dp; `.sm`: 6×12, 13px).
class KButton extends StatelessWidget {
  const KButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = KButtonVariant.primary,
    this.small = false,
    this.block = false,
    this.icon,
    this.look,
    this.leading,
    this.busy = false,
    this.haptic = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final KButtonVariant variant;
  final bool small;
  final bool block;
  final KinanIcon? icon;

  /// The icon and its colour. Null: read from [label], so every button has one.
  final KActionLook? look;
  final Widget? leading;
  final bool busy;

  /// Light impact on tap (primary actions such as "Add to cart").
  final bool haptic;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final t = KinanType.of(context);
    final enabled = onPressed != null && !busy;
    final (Color bg, Color fg, Color? border) = switch (variant) {
      KButtonVariant.primary => (k.jade, k.jadeInk, null),
      KButtonVariant.ghost => (k.surface, k.ink, k.line),
      KButtonVariant.quiet => (k.chip, k.ink, null),
      KButtonVariant.danger => (k.surface, k.bad, Color.lerp(k.line, k.bad, .4)),
      KButtonVariant.google => (Colors.white, const Color(0xFF1F1F1F), const Color(0xFFDADCE0)),
      KButtonVariant.gold => (k.marigold, k.marigoldInk, null),
    };
    final style = t.body(size: small ? 13 : 14, weight: FontWeight.w600, color: fg, height: 1.2);
    // Gold on the filled key, as on the website; the colour of the words where those are dark.
    final glyph = fg.computeLuminance() > .5 ? const Color(0xFFFFD257) : fg;
    final content = Row(
      mainAxisSize: block ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (busy)
          Padding(
            padding: const EdgeInsetsDirectional.only(end: 8),
            child: SizedBox.square(dimension: 16, child: CircularProgressIndicator(strokeWidth: 2, color: fg)),
          )
        else if (leading != null)
          Padding(
            padding: EdgeInsetsDirectional.only(end: variant == KButtonVariant.google ? 10 : 6),
            child: leading,
          )
        else if (variant == KButtonVariant.google)
          Padding(
            padding: const EdgeInsetsDirectional.only(end: 10),
            child: SvgPicture.string(_googleLogo, width: 18, height: 18, excludeFromSemantics: true),
          )
        else if (icon != null)
          Padding(
            padding: const EdgeInsetsDirectional.only(end: 6),
            child: KIcon(icon!, size: 18, color: variant == KButtonVariant.primary ? glyph : fg),
          )
        else
          Padding(
            padding: const EdgeInsetsDirectional.only(end: 6),
            child: KActionIcon(
              look ?? KActionLook.of(label),
              size: small ? 18 : 20,
              on: switch (variant) {
                KButtonVariant.primary => glyph,
                KButtonVariant.gold => fg,
                _ => null,
              },
            ),
          ),
        Flexible(
          child: Text(
            label,
            style: style,
            maxLines: variant == KButtonVariant.google ? 1 : 2,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
          ),
        ),
      ],
    );
    final press = enabled
        ? () {
            if (haptic) HapticFeedback.lightImpact();
            onPressed!();
          }
        : null;
    final face = Opacity(
      // `.btn:disabled { opacity: .5 }`
      opacity: enabled || busy ? 1 : .5,
      child: KKey3d(
        // Main keys stand on their own darker edge, the others on the line colour.
        edge: !enabled
            ? null
            : switch (variant) {
                KButtonVariant.primary || KButtonVariant.gold => k.keyEdge(bg),
                KButtonVariant.quiet => Color.lerp(bg, k.ink, .16),
                _ => border,
              },
        depth: variant == KButtonVariant.primary || variant == KButtonVariant.gold ? 3 : 2,
        child: Material(
          color: bg,
          shape: RoundedRectangleBorder(
            borderRadius: AppRadius.md,
            side: border == null ? BorderSide.none : BorderSide(color: border),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: press,
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: small ? AppSpacing.buttonHeightSmall : AppSpacing.buttonHeight),
              child: Padding(
                padding: small
                    ? const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 6)
                    : const EdgeInsetsDirectional.symmetric(horizontal: 16, vertical: 10),
                child: Center(widthFactor: block ? null : 1, child: content),
              ),
            ),
          ),
        ),
      ),
    );
    final button = small ? _TapRoom(onTap: press, child: face) : face;
    return Semantics(
      button: true,
      enabled: enabled,
      child: block ? SizedBox(width: double.infinity, child: button) : button,
    );
  }
}

/// A control that looks smaller than a finger (`.btn.sm`, `.chip`) still takes a [AppSpacing.tapTarget] high tap: the
/// space around it presses the same control.
class _TapRoom extends StatelessWidget {
  const _TapRoom({required this.onTap, required this.child});
  final VoidCallback? onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) => GestureDetector(
    behavior: HitTestBehavior.opaque,
    excludeFromSemantics: true,
    onTap: onTap,
    child: ConstrainedBox(
      constraints: const BoxConstraints(minHeight: AppSpacing.tapTarget),
      child: Align(widthFactor: 1, heightFactor: 1, child: child),
    ),
  );
}

/// `.iconbtn`: 42×42 circle, ink icon 22, chip hover; optional marigold badge.
class KIconButton extends StatelessWidget {
  const KIconButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.badge = 0,
    this.color,
    this.size = 42,
  });
  final KinanIcon icon;
  final String tooltip;
  final VoidCallback? onPressed;
  final int badge;
  final Color? color;
  final double size;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return Tooltip(
      message: tooltip,
      child: Semantics(
        button: true,
        label: badge > 0 ? '$tooltip ($badge)' : tooltip,
        child: SizedBox.square(
          dimension: size,
          // The badge sits outside the circular ink clip: inside it, its outer corner was cut off
          // (an egg shape). It ignores pointers so a tap on it still presses the button, as on the web.
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              Positioned.fill(
                child: Material(
                  type: MaterialType.transparency,
                  shape: const CircleBorder(),
                  clipBehavior: Clip.antiAlias,
                  child: InkWell(
                    onTap: onPressed,
                    child: Center(child: KIcon(icon, size: 22, color: color ?? k.ink)),
                  ),
                ),
              ),
              if (badge > 0) PositionedDirectional(top: 2, end: 0, child: IgnorePointer(child: KBadge(badge))),
            ],
          ),
        ),
      ),
    );
  }
}

// ───────────────────────────── .badge / .pill / .chip ─────────────────────────────

/// `.badge`: marigold, 18 high, radius 9, 700 11px.
class KBadge extends StatelessWidget {
  const KBadge(this.count, {super.key});
  final int count;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return Container(
      constraints: const BoxConstraints(minWidth: 18),
      height: 18,
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 5),
      decoration: BoxDecoration(color: k.marigold, borderRadius: BorderRadius.circular(9)),
      // Not Container.alignment: that expands the badge to fill a bounded slot (the tab bar's
      // full-width cart slot drew a bar across the whole tab). widthFactor 1 hugs the count.
      child: Center(
        widthFactor: 1,
        child: Text(
          count > 99 ? '99+' : '$count',
          style: TextStyle(fontFamily: KinanFonts.body, fontWeight: FontWeight.w700, fontSize: 11, height: 1, color: k.marigoldInk),
          textScaler: TextScaler.noScaling,
        ),
      ),
    );
  }
}

enum PillTone { neutral, ok, warn, bad }

/// Colour by meaning, the same rule as the website: red = needs attention or a problem,
/// yellow = rewards, money and things waiting, green = done.
enum KTone { red, yellow, green }

/// A line icon in a soft round tile coloured by [tone]. Yellow is a fill only: the icon on it stays dark.
class KToneIcon extends StatelessWidget {
  const KToneIcon(this.icon, {super.key, required this.tone, this.size = 36});
  final IconData icon;
  final KTone tone;
  final double size;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final (Color fg, Color bg) = switch (tone) {
      KTone.red => (k.bad, k.bad.withValues(alpha: .12)),
      KTone.yellow => (k.marigoldInk, k.marigold),
      KTone.green => (k.jadeText, k.jadeSoft),
    };
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
      child: Icon(icon, size: size * .55, color: fg),
    );
  }
}

/// `.pill` (+ `.ok` / `.warn` / `.bad`): 600 12px, radius 99, padding 3×10, a 6px dot before the text.
class KPill extends StatelessWidget {
  const KPill(this.text, {super.key, this.tone = PillTone.neutral});
  final String text;
  final PillTone tone;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final (Color fg, Color bg) = switch (tone) {
      PillTone.neutral => (k.ink2, k.chip),
      PillTone.ok => (k.ok, k.ok.withValues(alpha: .12)),
      // Colour by meaning: waiting is yellow (marigold dot, dark text on a soft yellow), problems are red
      PillTone.warn => (k.marigoldText, k.marigoldSoft),
      PillTone.bad => (k.bad, k.bad.withValues(alpha: .11)),
    };
    final dot = switch (tone) {
      PillTone.warn => k.marigold,
      PillTone.bad => k.dangerFill,
      _ => fg,
    };
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(color: bg, borderRadius: AppRadius.pill),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(
              color: dot,
              shape: BoxShape.circle,
              border: tone == PillTone.warn ? Border.all(color: k.warn, width: 1) : null,
            ),
          ),
          const SizedBox(width: 5),
          Flexible(
            child: Text(
              text,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: KinanType.of(context).body(size: 12, weight: FontWeight.w600, color: fg, height: 1.3),
            ),
          ),
        ],
      ),
    );
  }
}

/// `.chip` (category filter): radius 99, 1px line, padding 7×14, 14px; `.on`: jade fill, jade-ink, 600.
class KChip extends StatelessWidget {
  const KChip({super.key, required this.label, required this.selected, required this.onTap});
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return Semantics(
      selected: selected,
      button: true,
      child: _TapRoom(
        onTap: onTap,
        child: KKey3d(
          edge: selected ? k.keyEdge(k.jade) : k.line,
          radius: AppRadius.pill,
          depth: 2,
          child: Material(
            color: selected ? k.jade : k.surface,
            shape: RoundedRectangleBorder(
              borderRadius: AppRadius.pill,
              side: BorderSide(color: selected ? k.jadeText : k.line),
            ),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: onTap,
              child: Padding(
                padding: const EdgeInsetsDirectional.symmetric(horizontal: 14, vertical: 7),
                child: Text(
                  label,
                  style: KinanType.of(
                    context,
                  ).body(size: 14, weight: selected ? FontWeight.w600 : FontWeight.w400, color: selected ? k.jadeInk : k.ink, height: 1.3),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ───────────────────────────── .empty / .skeleton / .error / .nextstep ─────────────────────────────

/// `.empty`: centred, padding 48×16, gap 10, h3 in ink, text muted, optional button.
class KEmptyState extends StatelessWidget {
  const KEmptyState({super.key, required this.title, this.message, this.action, this.icon, this.art});
  final String title;
  final String? message;
  final Widget? action;
  final KinanIcon? icon;

  /// The 3D object of this state (takes the icon's place).
  final KArt? art;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final t = KinanType.of(context);
    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 16, vertical: 48),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (art != null) ...[
            KObject(art!),
            const SizedBox(height: 14),
          ] else if (icon != null) ...[
            KIcon(icon!, size: 40, color: k.muted.withValues(alpha: .7)),
            const SizedBox(height: 10),
          ],
          Text(title, textAlign: TextAlign.center, style: t.h3),
          if (message != null) ...[
            const SizedBox(height: 10),
            Text(
              message!,
              textAlign: TextAlign.center,
              style: t.body(color: k.muted),
            ),
          ],
          if (action != null) ...[const SizedBox(height: 10), action!],
        ],
      ),
    );
  }
}

/// `.skeleton`: chip → line → chip gradient sweeping every 1.2 s (static when the OS asks for reduced motion).
class KSkeleton extends StatefulWidget {
  const KSkeleton({super.key, this.width, this.height, this.aspectRatio, this.radius = AppRadius.md});
  final double? width;
  final double? height;
  final double? aspectRatio;
  final BorderRadius radius;

  @override
  State<KSkeleton> createState() => _KSkeletonState();
}

class _KSkeletonState extends State<KSkeleton> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1200));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _c.stop();
    } else if (!_c.isAnimating) {
      _c.repeat();
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    Widget box = AnimatedBuilder(
      animation: _c,
      builder: (_, _) => DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: widget.radius,
          gradient: LinearGradient(
            colors: [k.chip, k.line, k.chip],
            begin: Alignment(-3 + 4 * _c.value, 0),
            end: Alignment(-1 + 4 * _c.value, 0),
          ),
        ),
        child: SizedBox(width: widget.width, height: widget.height),
      ),
    );
    if (widget.aspectRatio != null) box = AspectRatio(aspectRatio: widget.aspectRatio!, child: box);
    return ExcludeSemantics(child: box);
  }
}

/// `.nextstep`: jade-soft box with a 3px jade start border, radius 10, padding 10×12.
class KNextStep extends StatelessWidget {
  const KNextStep({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return ClipRRect(
      borderRadius: AppRadius.md,
      child: Container(
        padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: k.jadeSoft,
          border: BorderDirectional(start: BorderSide(color: k.jadeText, width: 3)),
        ),
        child: child,
      ),
    );
  }
}

/// `.error`: bad colour, 14px, pre-wrap.
class KErrorText extends StatelessWidget {
  const KErrorText(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Semantics(
    liveRegion: true,
    child: Text(text, style: KinanType.of(context).body(size: 14, color: context.k.bad)),
  );
}

// ───────────────────────────── form fields ─────────────────────────────

/// `label.field`: 13px 600 ink-2 label, 6px gap, then the control.
class KField extends StatelessWidget {
  const KField({super.key, required this.label, required this.child});
  final String label;
  final Widget child;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    mainAxisSize: MainAxisSize.min,
    children: [
      Text(
        label,
        style: KinanType.of(context).body(size: 13, weight: FontWeight.w600, color: context.k.ink2, height: 1.3),
      ),
      const SizedBox(height: 6),
      child,
    ],
  );
}

/// `.seg`: two-way segmented control (chip track, radius 10, padding 4; selected segment surface + shadow).
class KSegmented<T> extends StatelessWidget {
  const KSegmented({super.key, required this.values, required this.labels, required this.selected, required this.onChanged});
  final List<T> values;
  final List<String> labels;
  final T selected;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final t = KinanType.of(context);
    return Container(
      padding: const EdgeInsetsDirectional.all(4),
      decoration: BoxDecoration(color: k.chip, borderRadius: AppRadius.md),
      child: Row(
        children: [
          for (var i = 0; i < values.length; i++)
            Expanded(
              child: Semantics(
                selected: values[i] == selected,
                button: true,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => onChanged(values[i]),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 150),
                    padding: const EdgeInsetsDirectional.all(8),
                    constraints: const BoxConstraints(minHeight: AppSpacing.tapTarget),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: values[i] == selected ? k.surface : Colors.transparent,
                      borderRadius: BorderRadius.circular(7),
                      boxShadow: values[i] == selected ? k.shadow : null,
                    ),
                    child: Text(
                      labels[i],
                      style: t.body(size: 14, weight: FontWeight.w600, color: values[i] == selected ? k.ink : k.muted, height: 1.2),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

// ───────────────────────────── brand, headings, shop logo, stars ─────────────────────────────

/// `.brand` for the shop: logo (32×32, radius 8, white) + "KINAN" + ".shop" (Bricolage 750 / 22px, −.03em).
class KBrand extends StatelessWidget {
  const KBrand({super.key});

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final style = TextStyle(
      fontFamily: KinanFonts.display,
      fontWeight: FontWeight.w700,
      fontSize: 22,
      height: 1.1,
      letterSpacing: 22 * -.03,
      color: k.ink,
    );
    return Semantics(
      label: 'KINAN Shop',
      header: true,
      child: ExcludeSemantics(
        child: Row(
          mainAxisSize: MainAxisSize.min,
          // Logo at the start edge (right in Arabic) like the website; the wordmark itself stays left-to-right.
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: ColoredBox(
                color: Colors.white,
                child: Image.asset('assets/images/logo-main.png', width: 32, height: 32, fit: BoxFit.contain),
              ),
            ),
            const SizedBox(width: 8),
            Text.rich(
              TextSpan(
                text: 'KINAN',
                children: [
                  TextSpan(
                    text: '.shop',
                    // `.brand-tld` is 600, which the website's @font-face serves from the regular file.
                    style: style.copyWith(fontWeight: KinanFonts.displayFile(FontWeight.w600)),
                  ),
                ],
              ),
              style: style,
              textDirection: TextDirection.ltr,
              textScaler: TextScaler.noScaling,
            ),
          ],
        ),
      ),
    );
  }
}

/// `.sechead`: section heading (h2) with an optional jade "See all →" link, margin 18 / 10.
class KSectionHead extends StatelessWidget {
  const KSectionHead(this.title, {super.key, this.action, this.onAction, this.trailing});
  final String title;
  final String? action;
  final VoidCallback? onAction;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final t = KinanType.of(context);
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: 18, bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Expanded(
            child: Semantics(header: true, child: Text(title, style: t.h2)),
          ),
          ?trailing,
          if (action != null)
            InkWell(
              onTap: onAction,
              borderRadius: AppRadius.sm,
              child: Padding(
                padding: const EdgeInsetsDirectional.symmetric(horizontal: 4, vertical: 8),
                child: Text(
                  action!,
                  style: t.body(size: 14, weight: FontWeight.w600, color: context.k.jadeText, height: 1.2),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// `.back`: muted 14px link with a back chevron (mirrored in Arabic).
class KBackLink extends StatelessWidget {
  const KBackLink({super.key, required this.label, required this.onTap});
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return InkWell(
      onTap: onTap,
      borderRadius: AppRadius.sm,
      child: Padding(
        padding: const EdgeInsetsDirectional.only(top: 14, bottom: 4, end: 8),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            KIcon(KinanIcon.back, size: 18, color: k.muted),
            const SizedBox(width: 4),
            Text(label, style: KinanType.of(context).body(size: 14, color: k.muted, height: 1.2)),
          ],
        ),
      ),
    );
  }
}

enum ShopLogoSize { small, normal, large }

/// `.slogo` (36 circle; `.sm` 22; `.lg` 64 radius 18): the shop's logo, else its initial on jade-soft.
class KShopLogo extends StatelessWidget {
  const KShopLogo({super.key, required this.name, this.logoUrl, this.size = ShopLogoSize.normal});
  final String name;
  final String? logoUrl;
  final ShopLogoSize size;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final (double d, BorderRadius r, double fs) = switch (size) {
      ShopLogoSize.small => (22.0, BorderRadius.circular(11), 11.0),
      ShopLogoSize.normal => (36.0, BorderRadius.circular(18), 15.0),
      ShopLogoSize.large => (64.0, BorderRadius.circular(18), 24.0),
    };
    final initial = name.trim().isEmpty ? '?' : name.trim().characters.first.toUpperCase();
    final fallback = Container(
      color: k.jadeSoft,
      alignment: Alignment.center,
      child: Text(
        initial,
        style: TextStyle(fontFamily: KinanFonts.body, fontWeight: FontWeight.w700, fontSize: fs, color: k.jadeText, height: 1),
        textScaler: TextScaler.noScaling,
      ),
    );
    final url = imageUrlFor(logoUrl);
    return ClipRRect(
      borderRadius: r,
      child: SizedBox.square(
        dimension: d,
        child: url != null
            ? Image.network(url, fit: BoxFit.cover, cacheWidth: (d * 3).round(), errorBuilder: (_, _, _) => fallback)
            : fallback,
      ),
    );
  }
}

/// `.avatar`: the customer's round picture (Google / Facebook), or the first letter of their name.
class KAvatar extends StatelessWidget {
  const KAvatar({super.key, required this.name, this.url, this.size = 26, this.fill, this.ink});
  final String name;
  final String? url;
  final double size;

  /// The colours of the initial; by default the theme's soft tone.
  final Color? fill, ink;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final fallback = Container(
      color: fill ?? k.jadeSoft,
      alignment: Alignment.center,
      child: Text(
        name.trim().isEmpty ? 'K' : name.trim().characters.first.toUpperCase(),
        style: TextStyle(
          fontFamily: KinanFonts.body,
          fontWeight: FontWeight.w700,
          fontSize: size * .42,
          color: ink ?? k.jadeText,
          height: 1,
        ),
        textScaler: TextScaler.noScaling,
      ),
    );
    final src = url;
    return ExcludeSemantics(
      child: ClipOval(
        child: SizedBox.square(
          dimension: size,
          child: src != null && src.startsWith('https://')
              ? Image.network(
                  src,
                  fit: BoxFit.cover,
                  cacheWidth: (size * 3).round(),
                  frameBuilder: (_, child, frame, sync) => sync || frame != null ? child : fallback,
                  errorBuilder: (_, _, _) => fallback,
                )
              : fallback,
        ),
      ),
    );
  }
}

/// `.stars`: a 14px amber star, the rating in 600 and the review count muted (12px).
class KStars extends StatelessWidget {
  const KStars({super.key, required this.rating, this.count});
  final double rating;
  final int? count;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final t = KinanType.of(context);
    final r = rating == rating.roundToDouble() ? rating.toStringAsFixed(0) : rating.toStringAsFixed(1);
    return Semantics(
      label: '$r / 5',
      child: ExcludeSemantics(
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const KIcon(KinanIcon.star, size: 14, color: AppColors.star),
            const SizedBox(width: 3),
            Text(
              r,
              style: t.body(size: 12, weight: FontWeight.w600, color: k.ink2, height: 1.2),
            ),
            if (count != null) ...[const SizedBox(width: 3), Text('($count)', style: t.body(size: 12, color: k.muted, height: 1.2))],
          ],
        ),
      ),
    );
  }
}

/// `.toast`: ink snack bar above the tab bar.
void showKToast(BuildContext context, String message, {SnackBarAction? action}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (messenger == null) return;
  messenger
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        content: Text(message),
        action: action,
        // Time to read and reach the action; it leaves by itself like every other toast.
        persist: false,
        duration: Duration(milliseconds: action == null ? 2600 : 6000),
      ),
    );
}

/// The page body: `.wrap` (16px sides) in a scroll view that respects the keyboard and safe areas.
class KPage extends StatelessWidget {
  const KPage({super.key, required this.children, this.onRefresh, this.controller, this.bottomPadding = 32});
  final List<Widget> children;
  final Future<void> Function()? onRefresh;
  final ScrollController? controller;
  final double bottomPadding;

  @override
  Widget build(BuildContext context) {
    final list = ListView(
      controller: controller,
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      padding: EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 0, AppSpacing.page, bottomPadding),
      physics: const AlwaysScrollableScrollPhysics(),
      children: children,
    );
    if (onRefresh == null) return list;
    return RefreshIndicator.adaptive(onRefresh: onRefresh!, color: context.k.jadeText, child: list);
  }
}

/// `details.panel.flat`: a folded section (return policy, about this product). The text is plain text only.
class KFold extends StatelessWidget {
  const KFold({super.key, required this.title, required this.text, this.size = 14});
  final String title;
  final String text;
  final double size;

  @override
  Widget build(BuildContext context) {
    final type = KinanType.of(context);
    return KPanel(
      padding: EdgeInsetsDirectional.zero,
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        // Its own transparent Material, so the tile's ink shows above the panel colour.
        child: Material(
          type: MaterialType.transparency,
          child: ExpansionTile(
            title: Text(
              title,
              style: type.body(size: size, weight: FontWeight.w700),
            ),
            expandedCrossAxisAlignment: CrossAxisAlignment.start,
            childrenPadding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 16),
            children: [SelectableText(text, style: type.body(size: size))],
          ),
        ),
      ),
    );
  }
}

/// `details.panel.acct-section`: a folding panel with a bold 54px summary and a jade chevron; any content inside.
class KDisclosure extends StatelessWidget {
  const KDisclosure({super.key, required this.title, required this.children, this.initiallyExpanded = false});
  final String title;
  final List<Widget> children;
  final bool initiallyExpanded;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return KPanel(
      padding: EdgeInsetsDirectional.zero,
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: Material(
          type: MaterialType.transparency,
          child: ExpansionTile(
            initiallyExpanded: initiallyExpanded,
            minTileHeight: 54,
            iconColor: k.jadeText,
            collapsedIconColor: k.jadeText,
            tilePadding: const EdgeInsetsDirectional.symmetric(horizontal: 16),
            title: Text(title, style: KinanType.of(context).body(weight: FontWeight.w700)),
            expandedCrossAxisAlignment: CrossAxisAlignment.stretch,
            childrenPadding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 16),
            children: [Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 12, children: children)],
          ),
        ),
      ),
    );
  }
}

/// `.acrow`: icon, bold title with a muted line under it, and a chevron; one tap target.
class KLinkRow extends StatelessWidget {
  const KLinkRow({super.key, required this.leading, required this.title, this.subtitle, required this.onTap, this.trailing});
  final Widget leading;
  final String title;
  final String? subtitle;
  final VoidCallback onTap;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    return InkWell(
      onTap: onTap,
      borderRadius: AppRadius.md,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 48),
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(vertical: 6),
          child: Row(
            spacing: 12,
            children: [
              Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: k.chip, borderRadius: AppRadius.md),
                child: leading,
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: type.body(weight: FontWeight.w700)),
                    if (subtitle != null) Text(subtitle!, style: type.body(size: 13, color: k.muted)),
                  ],
                ),
              ),
              trailing ?? Icon(Directionality.of(context) == TextDirection.rtl ? Icons.chevron_left : Icons.chevron_right, color: k.muted),
            ],
          ),
        ),
      ),
    );
  }
}
