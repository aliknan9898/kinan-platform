// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';

/// The six apps' launch screens: the app's own colour, and the plain colour of its system splash.
enum LaunchBrand {
  shop('Kinan', 'Shop', Color(0xFF036747)),
  seller('Kinan', 'Seller', Color(0xFF48278C)),
  admin('Kinan', 'Admin', Color(0xFF172923)),
  warehouse('Kinan', 'Warehouse', Color(0xFF1D4ED8), splash: Color(0xFFE8EEFD)),
  ship('Kinan', 'Ship', Color(0xFF10264D)),
  reels('KINAN', 'Reels', Color(0xFF0369A1));

  const LaunchBrand(this.first, this.second, this.color, {this.splash = const Color(0xFFFFFFFF)});
  final String first;
  final String second;
  final Color color;
  final Color splash;
}

/// Animated launch screen, placed around the whole app in `main.dart`.
///
/// It continues the system splash (same plain colour, logo in the centre): the app colour opens from behind the logo and
/// a 3D scene starts. The logo, a solid tile, makes a full turn between two orbits over a floor that runs towards the
/// viewer; the name stands up; then the camera flies through the logo into the app. The app is built and loads
/// underneath from the first frame, so nothing waits for it. A tap skips it; with "reduce motion" it is a short still
/// picture.
class LaunchIntro extends StatefulWidget {
  const LaunchIntro({super.key, required this.brand, required this.child, this.logo = 'assets/images/launch.png'});

  final LaunchBrand brand;
  final String logo;
  final Widget child;

  static const duration = Duration(milliseconds: 2400);
  static const stillDuration = Duration(milliseconds: 700);

  @override
  State<LaunchIntro> createState() => _LaunchIntroState();
}

class _LaunchIntroState extends State<LaunchIntro> with SingleTickerProviderStateMixin {
  late final AnimationController _clock;
  bool _done = false;
  bool _still = false;

  @override
  void initState() {
    super.initState();
    _still = WidgetsBinding.instance.platformDispatcher.accessibilityFeatures.disableAnimations;
    _clock =
        AnimationController(
          vsync: this,
          duration: _still ? LaunchIntro.stillDuration : LaunchIntro.duration,
          animationBehavior: AnimationBehavior.preserve,
        )..addStatusListener((status) {
          if (status == AnimationStatus.completed && mounted) setState(() => _done = true);
        });
    _clock.forward();
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  /// Fades out at once.
  void _skip() {
    if (_clock.value < _fadeFrom) _clock.forward(from: _fadeFrom);
  }

  static const _fadeFrom = .84;

  double _part(double from, double to, [Curve curve = Curves.easeOutCubic]) =>
      curve.transform(((_clock.value - from) / (to - from)).clamp(0.0, 1.0));

  @override
  Widget build(BuildContext context) => Stack(
    textDirection: TextDirection.ltr,
    fit: StackFit.expand,
    children: [
      widget.child,
      if (!_done)
        ExcludeSemantics(
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: _skip,
            child: Directionality(
              textDirection: TextDirection.ltr,
              child: AnimatedBuilder(animation: _clock, builder: (context, _) => _frame()),
            ),
          ),
        ),
    ],
  );

  /// How far apart the layers of the solid tile are, and how many there are.
  static const _layers = 11;
  static const _gap = 2.0;

  Widget _frame() {
    final brand = widget.brand;
    final open = _still ? 1.0 : _part(.04, .30, Curves.easeInOutCubic);
    final spin = _still ? 1.0 : _part(.08, .62);
    final orbit = _still ? 1.0 : _part(.20, .48);
    final name = _still ? 1.0 : _part(.42, .62);
    final leave = _part(_fadeFrom, 1, Curves.easeInCubic);
    final dive = _still ? 0.0 : leave;

    // Camera: looks from above and the side at first, then settles almost level.
    final view = Matrix4.identity()
      ..setEntry(3, 2, .0012)
      ..rotateX(.16 + (1 - spin) * (_clock.value < .08 ? 0 : .42) * open)
      ..rotateY(-(1 - spin) * .45 * open);
    // The tile: one full turn that ends slightly turned, so its thickness stays visible.
    final angle = _still ? .24 : (1 - spin) * -math.pi * 2 * open + .24 * spin;
    final tile = view.clone()..rotateY(angle);
    if (!_still && _clock.value <= .04) tile.setIdentity(); // the first frame matches the system splash

    return Opacity(
      opacity: (1 - _part(.90, 1, Curves.easeInCubic)).clamp(0.0, 1.0) * (_still ? 1 - leave : 1),
      child: CustomPaint(
        painter: _Stage(brand, open, _still ? 0 : _clock.value),
        child: Center(
          child: Stack(
            clipBehavior: Clip.none,
            alignment: Alignment.center,
            children: [
              Transform.scale(
                scale: 1 + dive * 5,
                child: SizedBox.square(
                  dimension: 300,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [_orbits(view, orbit, front: false), ..._tile(tile, open), _orbits(view, orbit, front: true)],
                  ),
                ),
              ),
              Positioned(
                top: 288,
                child: Opacity(
                  opacity: name * (1 - _part(_fadeFrom, .90)),
                  child: Transform(
                    alignment: Alignment.bottomCenter,
                    transform: Matrix4.identity()
                      ..setEntry(3, 2, .0016)
                      ..rotateX((1 - name) * -1.2),
                    child: Text.rich(
                      TextSpan(
                        text: '${brand.first} ',
                        children: [
                          TextSpan(
                            text: brand.second,
                            style: const TextStyle(color: _gold),
                          ),
                        ],
                      ),
                      textScaler: TextScaler.noScaling,
                      style: const TextStyle(
                        fontFamily: KinanFonts.display,
                        fontFamilyFallback: KinanFonts.bodyFallback,
                        fontWeight: FontWeight.w700,
                        fontSize: 32,
                        height: 1.2,
                        letterSpacing: -.4,
                        color: Color(0xFFFFFFFF),
                        decoration: TextDecoration.none,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// The solid tile: thin layers, painted from the farthest to the nearest. The logo is on the front one only.
  List<Widget> _tile(Matrix4 at, double open) {
    final facing = at.entry(2, 2) >= 0;
    final edge = Color.lerp(widget.brand.splash, const Color(0xFF5D6B64), .28 * open)!;
    return [
      for (var i = 0; i < _layers; i++)
        () {
          // Flutter's z axis points away from the reader, so the front face has the lowest z.
          final step = facing ? i : _layers - 1 - i;
          final z = (_layers - 1) / 2 * _gap - step * _gap;
          final front = step == _layers - 1;
          return Transform(
            alignment: Alignment.center,
            transform: at.clone()..translateByDouble(0, 0, z * open, 1),
            child: Container(
              width: 132,
              height: 132,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: front || step == 0 ? widget.brand.splash : edge,
                borderRadius: const BorderRadius.all(Radius.circular(33)),
              ),
              child: front && facing ? Image.asset(widget.logo, width: 112, height: 112, filterQuality: FilterQuality.medium) : null,
            ),
          );
        }(),
    ];
  }

  Widget _orbits(Matrix4 view, double grow, {required bool front}) => Positioned.fill(
    child: CustomPaint(painter: _Orbits(view, grow, _still ? 0 : _clock.value, front: front)),
  );
}

const _gold = Color(0xFFFFBD00);

/// Two circles in space around the tile. The far half is painted before the tile and the near half after it.
class _Orbits extends CustomPainter {
  const _Orbits(this.view, this.grow, this.time, {required this.front});
  final Matrix4 view;
  final double grow;
  final double time;
  final bool front;

  @override
  void paint(Canvas canvas, Size size) {
    if (grow <= 0) return;
    canvas.translate(size.width / 2, size.height / 2);
    _ring(canvas, 146, 1.1, -.2, _gold, 3, 7, time * 7);
    _ring(canvas, 123, 1.05, .62, const Color(0x8CFFFFFF), 2, 5.5, 2.4 - time * 6);
  }

  void _ring(Canvas canvas, double radius, double tilt, double roll, Color color, double width, double dot, double at) {
    final plane = view.clone()
      ..rotateZ(roll)
      ..rotateX(tilt);
    final r = radius * (.4 + .6 * grow);
    // z of a point on the ring, seen from the camera: negative is nearer.
    double depth(double a) => plane.entry(2, 0) * math.cos(a) * r + plane.entry(2, 1) * math.sin(a) * r;
    Offset point(double a) => MatrixUtils.transformPoint(plane, Offset(math.cos(a) * r, math.sin(a) * r));
    final paint = Paint()
      ..color = color.withValues(alpha: color.a * grow)
      ..style = PaintingStyle.stroke
      ..strokeWidth = width
      ..strokeCap = StrokeCap.round;
    const steps = 96;
    final path = Path();
    var drawing = false;
    for (var i = 0; i <= steps; i++) {
      final a = i / steps * math.pi * 2;
      if ((depth(a) < 0) != front) {
        drawing = false;
        continue;
      }
      final p = point(a);
      drawing ? path.lineTo(p.dx, p.dy) : path.moveTo(p.dx, p.dy);
      drawing = true;
    }
    canvas.drawPath(path, paint);
    if ((depth(at) < 0) == front) {
      canvas.drawCircle(point(at), dot * (1 - depth(at) / 700), Paint()..color = color.withValues(alpha: grow));
    }
  }

  @override
  bool shouldRepaint(_Orbits old) => old.time != time || old.grow != grow;
}

/// The splash colour, with the app colour opening from the centre and a floor running towards the reader.
class _Stage extends CustomPainter {
  const _Stage(this.brand, this.open, this.time);
  final LaunchBrand brand;
  final double open;
  final double time;

  @override
  void paint(Canvas canvas, Size size) {
    final all = Offset.zero & size;
    canvas.drawRect(all, Paint()..color = brand.splash);
    if (open <= 0) return;
    final center = all.center;
    final far = all.longestSide / 2 + all.shortestSide / 2;
    canvas
      ..clipPath(Path()..addOval(Rect.fromCircle(center: center, radius: open * far)))
      ..drawRect(
        all,
        Paint()
          ..shader = RadialGradient(
            colors: [
              Color.lerp(brand.color, const Color(0xFFFFFFFF), .16)!,
              brand.color,
              Color.lerp(brand.color, const Color(0xFF000000), .42)!,
            ],
            stops: const [0, .5, 1],
          ).createShader(Rect.fromCircle(center: center, radius: all.longestSide / 2)),
      );

    // Floor: lines meeting at the horizon, and cross lines that come nearer.
    final horizon = size.height * .56;
    final drop = size.height - horizon;
    final line = Paint()..strokeWidth = 1.2;
    Color at(double nearness) => Color.fromRGBO(255, 255, 255, .20 * math.sin(math.pi * nearness.clamp(0.0, 1.0)));
    for (var i = 0; i < 9; i++) {
      final z = 1 + i - (time * 5) % 1;
      if (z <= .5) continue;
      final near = .9 / z;
      line.color = at(near);
      canvas.drawLine(Offset(0, horizon + drop * near), Offset(size.width, horizon + drop * near), line);
    }
    final floor = Rect.fromLTWH(0, horizon, size.width, drop);
    line
      ..color = const Color(0xFFFFFFFF)
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [Color(0x00FFFFFF), Color(0x33FFFFFF), Color(0x00FFFFFF)],
      ).createShader(floor);
    for (var i = -10; i <= 10; i++) {
      canvas.drawLine(Offset(center.dx + i * 9, horizon), Offset(center.dx + i * size.width * .24, size.height), line);
    }
  }

  @override
  bool shouldRepaint(_Stage old) => old.open != open || old.time != time || old.brand != brand;
}
