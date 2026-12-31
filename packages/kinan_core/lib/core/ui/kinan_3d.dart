// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

/// The Kinan 3D design in the apps: the same objects, keys and bands as the website (`public/assets/kinan-3d.css`).
/// One scene per page at most: a [KBand] or an empty state, never both next to each other.

/// The 3D objects shared by the apps (`assets/objects/<name>.webp`, each at most 15 KB). They hold no text;
/// only the van carries the logo of its app.
enum KArt {
  addproduct,
  bell,
  booked,
  cart,
  heart,
  identity,
  neworder,
  offline,
  paid,
  parcel,
  payout,
  search,
  security,
  shelf,
  store,
  support,
  van,
  waiting,

  // Held only by the apps that show them (their `ownObjects`), so the others do not carry the files.
  catalogue(shared: false),
  inspect(shared: false),
  label(shared: false),
  pack(shared: false),
  scale(shared: false);

  const KArt({this.shared = true});

  /// In the shared package; false: only in the `assets/objects/` of the apps that use it.
  final bool shared;

  String get asset => 'assets/objects/$name.webp';
}

/// One 3D object, 64–140 px. Decoration only: the text beside it says the same, so screen readers skip it.
class KObject extends StatelessWidget {
  const KObject(this.art, {super.key, this.size = 112});
  final KArt art;
  final double size;

  @override
  Widget build(BuildContext context) => Image.asset(
    art.asset,
    package: context.k.ownObjects.contains(art.name) ? null : 'kinan_core',
    width: size,
    height: size,
    fit: BoxFit.contain,
    // Decoded at the size it is shown at: small in memory on every screen density.
    cacheHeight: (size * MediaQuery.devicePixelRatioOf(context)).ceil(),
    excludeFromSemantics: true,
    // The place is kept, so the text never jumps, and a missing file never shows an error to a customer.
    errorBuilder: (_, _, _) => SizedBox.square(dimension: size),
  );
}

/// A key: a solid edge under it, and it goes down when pressed. The edge is painted outside the child, so sizes stay the
/// same. With reduced motion it stays still.
class KKey3d extends StatefulWidget {
  const KKey3d({super.key, required this.edge, required this.child, this.radius = AppRadius.md, this.depth = 3});

  /// Null: flat (a disabled key).
  final Color? edge;
  final BorderRadius radius;
  final double depth;
  final Widget child;

  @override
  State<KKey3d> createState() => _KKey3dState();
}

class _KKey3dState extends State<KKey3d> {
  bool _down = false;

  void _set(bool v) {
    if (_down != v && mounted) setState(() => _down = v);
  }

  @override
  Widget build(BuildContext context) {
    final edge = widget.edge;
    final down = _down && edge != null && !MediaQuery.disableAnimationsOf(context);
    final offset = down ? widget.depth : 0.0;
    return Listener(
      onPointerDown: (_) => _set(true),
      onPointerUp: (_) => _set(false),
      onPointerCancel: (_) => _set(false),
      child: Transform.translate(
        offset: Offset(0, offset),
        transformHitTests: false,
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: widget.radius,
            boxShadow: edge == null || down ? null : [BoxShadow(color: edge, offset: Offset(0, widget.depth))],
          ),
          child: widget.child,
        ),
      ),
    );
  }
}

/// A card made of its own [Material] (a tappable tile) that stands on the page like a panel.
class KRaised extends StatelessWidget {
  const KRaised({super.key, required this.child, this.radius = AppRadius.lg});
  final BorderRadius radius;
  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(borderRadius: radius, boxShadow: context.k.raised),
    child: child,
  );
}

/// A text field looks pressed into the page: a soft shade under its top edge.
class KSunkenBorder extends OutlineInputBorder {
  const KSunkenBorder({super.borderSide, super.borderRadius, super.gapPadding, this.shade = const Color(0x1F172923)});
  final Color shade;

  @override
  KSunkenBorder copyWith({BorderSide? borderSide, BorderRadius? borderRadius, double? gapPadding}) => KSunkenBorder(
    borderSide: borderSide ?? this.borderSide,
    borderRadius: borderRadius ?? this.borderRadius,
    gapPadding: gapPadding ?? this.gapPadding,
    shade: shade,
  );

  @override
  KSunkenBorder scale(double t) =>
      KSunkenBorder(borderSide: borderSide.scale(t), borderRadius: borderRadius * t, gapPadding: gapPadding * t, shade: shade);

  static KSunkenBorder _between(KSunkenBorder a, KSunkenBorder b, double t) => KSunkenBorder(
    borderSide: BorderSide.lerp(a.borderSide, b.borderSide, t),
    borderRadius: BorderRadius.lerp(a.borderRadius, b.borderRadius, t)!,
    gapPadding: lerpDouble(a.gapPadding, b.gapPadding, t)!,
    shade: Color.lerp(a.shade, b.shade, t)!,
  );

  @override
  ShapeBorder? lerpFrom(ShapeBorder? a, double t) => a is KSunkenBorder ? _between(a, this, t) : super.lerpFrom(a, t);

  @override
  ShapeBorder? lerpTo(ShapeBorder? b, double t) => b is KSunkenBorder ? _between(this, b, t) : super.lerpTo(b, t);

  @override
  void paint(
    Canvas canvas,
    Rect rect, {
    double? gapStart,
    double gapExtent = 0.0,
    double gapPercentage = 0.0,
    TextDirection? textDirection,
  }) {
    final shape = borderRadius.resolve(textDirection).toRRect(rect);
    final top = Rect.fromLTWH(rect.left, rect.top, rect.width, 7);
    canvas
      ..save()
      ..clipRRect(shape)
      ..drawRect(
        top,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [shade, shade.withValues(alpha: 0)],
          ).createShader(top),
      )
      ..restore();
    super.paint(canvas, rect, gapStart: gapStart, gapExtent: gapExtent, gapPercentage: gapPercentage, textDirection: textDirection);
  }

  @override
  bool operator ==(Object other) => other is KSunkenBorder && other.shade == shade && super == other;

  @override
  int get hashCode => Object.hash(super.hashCode, shade);
}

/// The brand band at the top of an app's main screen: brand gradient, title, one line of text and one 3D object.
class KBand extends StatelessWidget {
  const KBand({
    super.key,
    this.title,
    this.subtitle,
    this.art,
    this.picture,
    this.color,
    this.header = true,
    this.flush = false,
    this.children = const [],
  });
  final String? title;
  final String? subtitle;
  final KArt? art;

  /// A picture of the app's own in the place of [art].
  final Widget? picture;

  /// The app's brand colour by default. White text must stay readable on it.
  final Color? color;

  /// The title is the page's heading.
  final bool header;

  /// Edge to edge at the very top of a page: only the bottom corners are round.
  final bool flush;

  /// Below the title, in white: use [onBand] for text colours.
  final List<Widget> children;

  static const onBand = Color(0xFFFFFFFF);

  /// 92% white: still above 4.5:1 on every brand colour.
  static const onBandSoft = Color(0xEBFFFFFF);

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    final fill = color ?? k.jade;
    final edge = k.keyEdge(fill);
    return Container(
      padding: EdgeInsetsDirectional.fromSTEB(16, flush ? 4 : 12, 12, flush ? 10 : 14),
      decoration: BoxDecoration(
        borderRadius: flush ? const BorderRadius.vertical(bottom: Radius.circular(18)) : const BorderRadius.all(Radius.circular(18)),
        gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [fill, edge]),
        boxShadow: [
          BoxShadow(color: Color.lerp(edge, Colors.black, .35)!, offset: const Offset(0, 4)),
          if (!k.dark) const BoxShadow(color: Color(0x33172923), offset: Offset(0, 14), blurRadius: 20, spreadRadius: -8),
        ],
      ),
      child: LayoutBuilder(
        builder: (context, box) {
          // Large text needs the whole width: the object gives way first.
          final scale = MediaQuery.textScalerOf(context).scale(16) / 16;
          final object = (art != null || picture != null) && scale < 1.6 && box.maxWidth >= 220;
          return Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (title != null)
                      Semantics(
                        header: header,
                        child: Text(title!, style: type.display(size: 19, color: onBand)),
                      ),
                    if (subtitle != null) ...[const SizedBox(height: 2), Text(subtitle!, style: type.body(size: 13, color: onBandSoft))],
                    ...children,
                  ],
                ),
              ),
              if (object) ...[const SizedBox(width: 12), picture ?? KObject(art!, size: box.maxWidth >= 300 ? 72 : 60)],
            ],
          );
        },
      ),
    );
  }
}
