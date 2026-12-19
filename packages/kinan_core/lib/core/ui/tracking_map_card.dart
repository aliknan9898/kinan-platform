// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import 'geo/world_map_data.dart';

/// A place on the map, in degrees.
@immutable
class GeoPoint {
  const GeoPoint(this.lat, this.lon);
  final double lat;
  final double lon;

  /// Label point of a country (ISO 3166-1 alpha-2, any case); null for an unknown code.
  static GeoPoint? ofCountry(String? iso2) {
    final p = countryLabelPoints[(iso2 ?? '').trim().toUpperCase()];
    return p == null ? null : GeoPoint(p.$1, p.$2);
  }

  @override
  bool operator ==(Object other) => other is GeoPoint && other.lat == lat && other.lon == lon;

  @override
  int get hashCode => Object.hash(lat, lon);
}

/// Map card of the Shop (and Ship) tracking screen: a dotted world map, a dashed route from [origin] to
/// [destination], a vehicle marker at [progress] with the [statusLabel] pill above it, and an optional [chipLabel]
/// in the top corner.
///
/// The map is drawn from bundled Natural Earth outlines (public domain): no map SDK, no API key, no network, no
/// location permission. The two ends are the origin hub and the destination country, and [progress] is the shipment's
/// stage reported by the backend — never a GPS fix. Geography is not mirrored in Arabic; only the overlays follow
/// the reading direction.
class TrackingMapCard extends StatelessWidget {
  const TrackingMapCard({
    super.key,
    required this.origin,
    required this.destination,
    required this.originLabel,
    required this.destinationLabel,
    required this.statusLabel,
    required this.progress,
    this.chipLabel,
    this.vehicleIcon = Icons.local_shipping_rounded,
    this.orientVehicle = false,
    this.height = 230,
  });

  final GeoPoint origin;
  final GeoPoint destination;
  final String originLabel;
  final String destinationLabel;
  final String statusLabel;
  final String? chipLabel;
  final IconData vehicleIcon;

  /// Turn [vehicleIcon] (drawn pointing up, like [Icons.flight]) to face along the route.
  final bool orientVehicle;

  /// Fraction of the route completed; values outside 0–1 (or NaN) are clamped.
  final double progress;
  final double height;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    final p = progress.isNaN ? 0.0 : progress.clamp(0.0, 1.0);
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Semantics(
      container: true,
      label: '$originLabel → $destinationLabel, $statusLabel',
      excludeSemantics: true,
      child: Container(
        height: height,
        color: k.soft,
        child: LayoutBuilder(
          builder: (context, box) {
            final size = Size(box.maxWidth.isFinite ? box.maxWidth : 360, height);
            final view = MapViewport.fit(size, origin, destination);
            final from = view.toScreen(origin);
            final to = view.toScreen(destination);
            final here = WorldRoutePainter.at(from, to, p);
            final labelMax = size.width * .55;
            Widget label(Offset at, String text, {bool above = false}) => Positioned.fill(
              child: Padding(
                padding: EdgeInsets.only(top: above ? 0 : at.dy + 12, bottom: above ? size.height - at.dy + 12 : 0),
                child: Align(
                  alignment: Alignment((at.dx / size.width) * 2 - 1, above ? 1 : -1),
                  child: _MapPill(text: text, maxWidth: labelMax),
                ),
              ),
            );
            return Stack(
              children: [
                Positioned.fill(
                  child: CustomPaint(
                    painter: WorldRoutePainter(
                      view: view,
                      from: from,
                      to: to,
                      progress: p,
                      land: (dark ? k.ink2 : k.muted).withValues(alpha: dark ? .30 : .32),
                      route: k.jade,
                      rest: k.jade.withValues(alpha: .45),
                      hub: k.surface,
                    ),
                  ),
                ),
                label(from, originLabel),
                label(to, destinationLabel),
                // Vehicle marker and status pill; drawn last so they sit above the hub labels.
                Positioned(
                  left: here.dx - 18,
                  top: here.dy - 18,
                  child: Container(
                    key: const Key('trackingMap.vehicle'),
                    width: 36,
                    height: 36,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: k.surface,
                      border: Border.all(color: k.jade, width: 2),
                      boxShadow: const [BoxShadow(color: Color(0x33000000), blurRadius: 8, offset: Offset(0, 2))],
                    ),
                    child: Transform.rotate(
                      angle: orientVehicle ? WorldRoutePainter.heading(from, to, p) + math.pi / 2 : 0,
                      child: Icon(vehicleIcon, size: 19, color: k.jade),
                    ),
                  ),
                ),
                // Status pill above the vehicle: the hub labels sit below their pins.
                Positioned.fill(
                  child: Padding(
                    padding: EdgeInsets.only(bottom: math.max(0, size.height - here.dy + 22)),
                    child: Align(
                      alignment: Alignment((here.dx / size.width) * 2 - 1, 1),
                      child: Container(
                        key: const Key('trackingMap.status'),
                        constraints: BoxConstraints(maxWidth: size.width * .6),
                        padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 5),
                        decoration: BoxDecoration(color: k.marigold, borderRadius: AppRadius.pill),
                        child: Text(
                          statusLabel,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: type.body(size: 12, weight: FontWeight.w700, color: k.marigoldInk, height: 1.3),
                        ),
                      ),
                    ),
                  ),
                ),
                if ((chipLabel ?? '').isNotEmpty)
                  PositionedDirectional(
                    top: 12,
                    start: 12,
                    child: Container(
                      constraints: BoxConstraints(maxWidth: size.width * .75),
                      padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: k.surface,
                        borderRadius: AppRadius.pill,
                        border: Border.all(color: k.line),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 7,
                            height: 7,
                            decoration: BoxDecoration(shape: BoxShape.circle, color: k.jade),
                          ),
                          const SizedBox(width: 6),
                          Flexible(
                            child: Text(
                              chipLabel!,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: type.body(size: 11.5, weight: FontWeight.w600, color: k.ink, height: 1.3),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _MapPill extends StatelessWidget {
  const _MapPill({required this.text, required this.maxWidth});
  final String text;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return Container(
      constraints: BoxConstraints(maxWidth: maxWidth),
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: k.surface,
        borderRadius: AppRadius.pill,
        border: Border.all(color: k.line),
      ),
      child: Text(
        text,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: KinanType.of(context).body(size: 11.5, weight: FontWeight.w600, color: k.ink, height: 1.3),
      ),
    );
  }
}

/// Web-Mercator window of the world that frames two places in a box, leaving room for the labels and the chip.
@immutable
class MapViewport {
  const MapViewport._(this.size, this.center, this.scale);

  /// Box size in logical pixels.
  final Size size;

  /// Projected point drawn at [anchor].
  final Offset center;

  /// Pixels per projected degree.
  final double scale;

  /// Where the midpoint of the route sits in the box (a little low, so the arc and the chip have room above).
  Offset get anchor => Offset(size.width / 2, size.height * .64);

  /// Fits [a] and [b] into the middle of a box of [size]; at least ~30° of longitude stay visible.
  factory MapViewport.fit(Size size, GeoPoint a, GeoPoint b) {
    final pa = project(a);
    final pb = project(b);
    final dx = (pa.dx - pb.dx).abs();
    final dy = (pa.dy - pb.dy).abs();
    final w = math.max(size.width, 1.0);
    final h = math.max(size.height, 1.0);
    final scale = [w * .62 / math.max(dx, 1e-6), h * .3 / math.max(dy, 1e-6), w / 30].reduce(math.min);
    return MapViewport._(size, (pa + pb) / 2, scale);
  }

  /// Web-Mercator projection in degrees: x = longitude, y = northing (grows downwards on screen).
  static Offset project(GeoPoint p) {
    final lat = p.lat.clamp(-80.0, 80.0) * math.pi / 180;
    return Offset(p.lon, -math.log(math.tan(math.pi / 4 + lat / 2)) * 180 / math.pi);
  }

  Offset toScreen(GeoPoint p) => projectedToScreen(project(p));

  Offset projectedToScreen(Offset q) => anchor + (q - center) * scale;

  Offset screenToProjected(Offset s) => center + (s - anchor) / scale;

  @override
  bool operator ==(Object other) => other is MapViewport && other.size == size && other.center == center && other.scale == scale;

  @override
  int get hashCode => Object.hash(size, center, scale);
}

/// Paints the dotted land, the dashed route (travelled part solid) and the two hubs.
@visibleForTesting
class WorldRoutePainter extends CustomPainter {
  WorldRoutePainter({
    required this.view,
    required this.from,
    required this.to,
    required this.progress,
    required this.land,
    required this.route,
    required this.rest,
    required this.hub,
  });

  final MapViewport view;
  final Offset from;
  final Offset to;
  final double progress;
  final Color land;
  final Color route;
  final Color rest;
  final Color hub;

  static const double _grid = 6;

  /// Land outlines in projected degrees, decoded once.
  static final Path _land = () {
    final path = Path();
    for (final ring in worldLandRings) {
      final v = ring.split(',').map(int.parse).toList(growable: false);
      for (var i = 0; i + 1 < v.length; i += 2) {
        final q = MapViewport.project(GeoPoint(v[i + 1] / 10, v[i] / 10));
        i == 0 ? path.moveTo(q.dx, q.dy) : path.lineTo(q.dx, q.dy);
      }
      path.close();
    }
    return path;
  }();

  /// Dot centres of the last few viewports: testing every grid point against the outline is the costly part.
  static final Map<MapViewport, List<Offset>> _dots = {};

  /// Grid cells of the box whose centre falls on land, for [view].
  static List<Offset> landDots(MapViewport view) {
    final hit = _dots[view];
    if (hit != null) return hit;
    final dots = <Offset>[];
    for (var y = _grid / 2; y < view.size.height; y += _grid) {
      for (var x = _grid / 2; x < view.size.width; x += _grid) {
        final s = Offset(x, y);
        if (_land.contains(view.screenToProjected(s))) dots.add(s);
      }
    }
    if (_dots.length >= 6) _dots.remove(_dots.keys.first);
    return _dots[view] = dots;
  }

  /// Control point of the route: above the chord, by a third of its length.
  static Offset control(Offset a, Offset b) {
    final mid = (a + b) / 2;
    final len = (b - a).distance;
    return mid - Offset(0, math.max(24, len * .33));
  }

  /// The point on the route at fraction [t].
  static Offset at(Offset a, Offset b, double t) {
    final c = control(a, b);
    final u = 1 - t;
    return a * (u * u) + c * (2 * u * t) + b * (t * t);
  }

  /// Direction of travel (radians, screen axes) at fraction [t].
  static double heading(Offset a, Offset b, double t) {
    final c = control(a, b);
    final d = (c - a) * (2 * (1 - t)) + (b - c) * (2 * t);
    return math.atan2(d.dy, d.dx);
  }

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    canvas.save();
    canvas.clipRect(Offset.zero & size);
    final dot = Paint()..color = land;
    for (final d in landDots(view)) {
      canvas.drawCircle(d, 1.6, dot);
    }
    final c = control(from, to);
    final path = Path()
      ..moveTo(from.dx, from.dy)
      ..quadraticBezierTo(c.dx, c.dy, to.dx, to.dy);
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round;
    for (final m in path.computeMetrics()) {
      final done = m.length * progress;
      canvas.drawPath(m.extractPath(0, done), stroke..color = route);
      for (var s = done; s < m.length; s += 11) {
        canvas.drawPath(m.extractPath(s, math.min(s + 6, m.length)), stroke..color = rest);
      }
    }
    for (final (i, p) in [from, to].indexed) {
      canvas.drawCircle(p, 8, Paint()..color = route.withValues(alpha: .18));
      canvas.drawCircle(p, 5, Paint()..color = i == 0 || progress >= 1 ? route : hub);
      canvas.drawCircle(
        p,
        5,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..color = route,
      );
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(WorldRoutePainter old) =>
      old.view != view ||
      old.from != from ||
      old.to != to ||
      old.progress != progress ||
      old.land != land ||
      old.route != route ||
      old.rest != rest ||
      old.hub != hub;
}
