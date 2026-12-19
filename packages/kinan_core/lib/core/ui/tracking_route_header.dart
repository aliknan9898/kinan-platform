// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

/// Vector route header for the KINAN Shop and KINAN Ship tracking screens.
///
/// Drawn with a [CustomPainter]: no map SDK, no API keys, no location permission, and no device position is read.
/// [progress] (0–1) is the shipment's stage as reported by the backend, not a GPS fix. The route runs from the
/// start side to the end side, so the origin sits on the right in Arabic.
class TrackingRouteHeader extends StatelessWidget {
  const TrackingRouteHeader({
    super.key,
    required this.fromLabel,
    required this.toLabel,
    required this.etaLabel,
    required this.progress,
    this.height = 230,
  });

  final String fromLabel;
  final String toLabel;
  final String etaLabel;

  /// Fraction of the route completed; values outside 0–1 are clamped.
  final double progress;
  final double height;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final p = progress.isNaN ? 0.0 : progress.clamp(0.0, 1.0);
    return Semantics(
      container: true,
      label: '$fromLabel → $toLabel, $etaLabel',
      excludeSemantics: true,
      child: Container(
        height: height,
        decoration: BoxDecoration(
          color: k.jadeSoft,
          border: Border(bottom: BorderSide(color: k.line)),
        ),
        child: LayoutBuilder(
          builder: (context, box) {
            // Each hub label may use up to 45 % of the width, so the two never overlap.
            final hubMax = box.maxWidth.isFinite ? box.maxWidth * .45 : 200.0;
            return Stack(
              children: [
                Positioned.fill(
                  child: CustomPaint(
                    painter: RouteArcPainter(color: k.jade, track: k.line, dot: k.marigold, progress: p, rtl: rtl),
                  ),
                ),
                Align(
                  alignment: const Alignment(0, -0.35),
                  child: Container(
                    constraints: BoxConstraints(maxWidth: box.maxWidth.isFinite ? box.maxWidth * .8 : 320),
                    padding: const EdgeInsetsDirectional.symmetric(horizontal: 14, vertical: 6),
                    decoration: BoxDecoration(color: k.marigold, borderRadius: AppRadius.pill),
                    child: Text(
                      etaLabel,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: type.body(size: 12.5, weight: FontWeight.w700, color: k.marigoldInk, height: 1.3),
                    ),
                  ),
                ),
                PositionedDirectional(
                  bottom: 24,
                  start: 16,
                  child: _HubPill(label: fromLabel, maxWidth: hubMax),
                ),
                PositionedDirectional(
                  bottom: 24,
                  end: 16,
                  child: _HubPill(label: toLabel, maxWidth: hubMax),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _HubPill extends StatelessWidget {
  const _HubPill({required this.label, required this.maxWidth});
  final String label;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return Container(
      constraints: BoxConstraints(maxWidth: maxWidth),
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 5),
      decoration: BoxDecoration(
        color: k.surface,
        border: Border.all(color: k.line),
        borderRadius: AppRadius.pill,
      ),
      child: Text(
        label,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: KinanType.of(context).body(size: 12, weight: FontWeight.w600, color: k.ink, height: 1.3),
      ),
    );
  }
}

/// Curved route between two hubs: a full track in [track], the travelled part in [color] and a [dot] at [progress].
@visibleForTesting
class RouteArcPainter extends CustomPainter {
  const RouteArcPainter({required this.color, required this.track, required this.dot, required this.progress, required this.rtl});

  final Color color;
  final Color track;
  final Color dot;
  final double progress;
  final bool rtl;

  /// Start, control and end points of the quadratic route in a box of [size] (start side first).
  static (Offset, Offset, Offset) points(Size size, {required bool rtl}) {
    final y = size.height * .72;
    final inset = math.min(48.0, size.width * .15);
    final a = Offset(inset, y);
    final b = Offset(size.width - inset, y);
    final c = Offset(size.width / 2, size.height * .18);
    return rtl ? (b, c, a) : (a, c, b);
  }

  /// The point on the route at fraction [t].
  static Offset at(Size size, double t, {required bool rtl}) {
    final (a, c, b) = points(size, rtl: rtl);
    final u = 1 - t;
    return a * (u * u) + c * (2 * u * t) + b * (t * t);
  }

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    final (a, c, b) = points(size, rtl: rtl);
    final route = Path()
      ..moveTo(a.dx, a.dy)
      ..quadraticBezierTo(c.dx, c.dy, b.dx, b.dy);
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(route, stroke..color = track);
    for (final metric in route.computeMetrics()) {
      canvas.drawPath(metric.extractPath(0, metric.length * progress), stroke..color = color);
    }
    final hub = Paint()..color = color;
    canvas.drawCircle(a, 6, hub);
    canvas.drawCircle(b, 6, hub..color = progress >= 1 ? color : track);
    final here = at(size, progress, rtl: rtl);
    canvas.drawCircle(here, 9, Paint()..color = dot);
    canvas.drawCircle(here, 4, Paint()..color = color);
  }

  @override
  bool shouldRepaint(RouteArcPainter old) =>
      old.progress != progress || old.color != color || old.track != track || old.dot != dot || old.rtl != rtl;
}
