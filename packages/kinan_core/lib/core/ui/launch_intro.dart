// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:math' as math;
import 'dart:ui' show ImageFilter;

import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';
import 'kinan_ui.dart';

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
/// It continues the system splash (same plain colour, logo in the centre), then shows the app's own 3D scene: the
/// lights come up on the stage, the original logo flies in as a solid body and turns between two rings of light, the
/// app's objects land on both sides, the name stands up, and the camera flies through the logo into the app. The
/// pictures are rendered by scripts/launch-scenes. The app is built and loads underneath from the first frame, so
/// nothing waits for it. A tap skips it; with "reduce motion" it is a short still picture.
class LaunchIntro extends StatefulWidget {
  const LaunchIntro({super.key, required this.brand, required this.child, this.logo = 'assets/images/launch.png'});

  final LaunchBrand brand;
  final String logo;
  final Widget child;

  static const duration = Duration(milliseconds: 2800);
  static const stillDuration = Duration(milliseconds: 900);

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

  static const _fadeFrom = .86;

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
              child: LayoutBuilder(
                builder: (context, box) => AnimatedBuilder(animation: _clock, builder: (context, _) => _frame(box.biggest)),
              ),
            ),
          ),
        ),
    ],
  );

  Widget _frame(Size screen) {
    final brand = widget.brand;
    final open = _still ? 1.0 : _part(.03, .20, Curves.easeInOutCubic);
    final light = _still ? 1.0 : _part(.08, .36);
    final fly = _still ? 1.0 : _part(.16, .58);
    final ring = _still ? 1.0 : _part(.18, .42);
    final left = _still ? 1.0 : _part(.38, .60, Curves.easeOutBack);
    final right = _still ? 1.0 : _part(.43, .65, Curves.easeOutBack);
    final name = _still ? 1.0 : _part(.56, .74);
    final leave = _part(_fadeFrom, 1, Curves.easeInCubic);
    final dive = _still ? 0.0 : leave;

    // The pictures are 1:2. They fill a phone, and stand in the middle of a wide screen over a blurred copy.
    final wide = screen.width / screen.height > 5 / 8;
    final w = wide ? screen.height / 2 : math.max(screen.width, screen.height / 2);
    final h = w * 2;
    Widget picture(String part, {BoxFit fit = BoxFit.fill}) =>
        Image.asset('assets/images/launch-$part.webp', fit: fit, gaplessPlayback: true, excludeFromSemantics: true);

    final view = Matrix4.identity()
      ..setEntry(3, 2, .46 / w)
      ..rotateX(.10 + (1 - fly) * .34);
    // The logo comes from the distance, makes one full turn and stops slightly turned, so its thickness stays visible.
    final body = view.clone()
      ..rotateY(.34 - (1 - fly) * math.pi * 2.2)
      ..scaleByDouble(fly, fly, fly, 1);

    Widget side(String part, double t, double way) => Align(
      alignment: Alignment(way, .125),
      child: FractionallySizedBox(
        widthFactor: .5,
        heightFactor: .36,
        child: Opacity(
          opacity: (t * 1.8).clamp(0.0, 1.0),
          child: Transform.translate(
            offset: Offset(way * w * .24 * (1 - t), -h * .05 * (1 - t)),
            child: Transform.rotate(
              angle: way * .18 * (1 - t),
              child: Transform.scale(scale: .55 + .45 * t, child: picture(part)),
            ),
          ),
        ),
      ),
    );

    return Opacity(
      opacity: (1 - _part(.91, 1, Curves.easeInCubic)).clamp(0.0, 1.0) * (_still ? 1 - leave : 1),
      child: Stack(
        fit: StackFit.expand,
        children: [
          ColoredBox(color: brand.splash),
          if (open < 1)
            Center(
              child: Opacity(
                opacity: 1 - open,
                child: Transform.scale(
                  scale: 1 - open * .3,
                  child: Image.asset(widget.logo, width: 112, height: 112, filterQuality: FilterQuality.medium),
                ),
              ),
            ),
          Opacity(
            opacity: open,
            child: ClipRect(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  ColoredBox(color: Color.lerp(brand.color, const Color(0xFF000000), .5)!),
                  if (wide)
                    ImageFiltered(
                      imageFilter: ImageFilter.blur(sigmaX: 40, sigmaY: 40),
                      child: Opacity(
                        opacity: .6 * light,
                        child: picture('set', fit: BoxFit.cover),
                      ),
                    ),
                  OverflowBox(
                    minWidth: w,
                    maxWidth: w,
                    minHeight: h,
                    maxHeight: h,
                    child: Transform.scale(
                      scale: 1 + dive * 3.6,
                      alignment: const Alignment(0, -.24),
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          Opacity(
                            opacity: light,
                            child: Transform.scale(scale: 1.14 - .14 * light, child: wide ? _softSides(picture('set')) : picture('set')),
                          ),
                          side('left', left, -1),
                          side('right', right, 1),
                          Align(
                            alignment: const Alignment(0, -.3),
                            child: SizedBox.square(
                              dimension: w * .9,
                              child: Stack(
                                alignment: Alignment.center,
                                children: [
                                  _rings(view, ring, w, front: false),
                                  if (fly > 0) SolidLogo(size: w * .46, transform: body),
                                  _rings(view, ring, w, front: true),
                                ],
                              ),
                            ),
                          ),
                          Positioned(
                            top: h * .735,
                            left: 0,
                            right: 0,
                            child: Opacity(opacity: name, child: _name(w, name)),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _softSides(Widget child) => ShaderMask(
    blendMode: BlendMode.dstIn,
    shaderCallback: (r) => const LinearGradient(
      colors: [Color(0x00000000), Color(0xFF000000), Color(0xFF000000), Color(0x00000000)],
      stops: [0, .2, .8, 1],
    ).createShader(r),
    child: child,
  );

  Widget _name(double w, double t) => Transform(
    alignment: Alignment.bottomCenter,
    transform: Matrix4.identity()
      ..setEntry(3, 2, .0016)
      ..rotateX((1 - t) * -1.2),
    child: Text.rich(
      TextSpan(
        text: '${widget.brand.first} ',
        children: [
          TextSpan(
            text: widget.brand.second,
            style: const TextStyle(color: _gold),
          ),
        ],
      ),
      textAlign: TextAlign.center,
      maxLines: 1,
      textScaler: TextScaler.noScaling,
      style: TextStyle(
        fontFamily: KinanFonts.display,
        fontFamilyFallback: KinanFonts.bodyFallback,
        fontWeight: FontWeight.w700,
        fontSize: w * .094,
        height: 1.2,
        letterSpacing: -.4,
        color: const Color(0xFFFFFFFF),
        shadows: const [Shadow(color: Color(0x66000000), blurRadius: 8, offset: Offset(0, 2))],
        decoration: TextDecoration.none,
      ),
    ),
  );

  Widget _rings(Matrix4 view, double grow, double w, {required bool front}) => Positioned.fill(
    child: CustomPaint(painter: _Rings(view, grow, _still ? 0 : _clock.value, w, front: front)),
  );
}

const _gold = Color(0xFFFFBD00);

/// The app's original logo file as a solid body: its own outline repeated in depth, and the untouched logo in front.
class SolidLogo extends StatelessWidget {
  const SolidLogo({super.key, required this.size, required this.transform});
  final double size;
  final Matrix4 transform;

  static const _layers = 11;

  @override
  Widget build(BuildContext context) {
    final facing = transform.entry(2, 2) >= 0;
    const file = 'assets/images/launch-logo.webp';
    return Stack(
      alignment: Alignment.center,
      children: [
        // Painted from the farthest layer to the nearest. Flutter's z axis runs away from the reader.
        for (var i = 0; i < _layers; i++)
          () {
            final step = facing ? i : _layers - 1 - i;
            final face = step == _layers - 1;
            return Transform(
              alignment: Alignment.center,
              transform: transform.clone()..translateByDouble(0, 0, ((_layers - 1) / 2 - step) * size * .0125, 1),
              child: Image.asset(
                file,
                width: size,
                height: size,
                gaplessPlayback: true,
                excludeFromSemantics: true,
                filterQuality: FilterQuality.medium,
                color: face && facing ? null : Color.lerp(const Color(0xFFB9BEB6), const Color(0xFFFFFFFF), step / _layers),
                colorBlendMode: face && facing ? null : BlendMode.srcIn,
              ),
            );
          }(),
      ],
    );
  }
}

/// Two rings of light around the logo. The far half is painted before the logo and the near half after it.
class _Rings extends CustomPainter {
  const _Rings(this.view, this.grow, this.time, this.w, {required this.front});
  final Matrix4 view;
  final double grow;
  final double time;
  final double w;
  final bool front;

  @override
  void paint(Canvas canvas, Size size) {
    if (grow <= 0) return;
    canvas.translate(size.width / 2, size.height / 2);
    _ring(canvas, w * .42, 1.22, -.2, const Color(0xFFFFD257), w * .010, w * .018, time * 7, glow: true);
    _ring(canvas, w * .34, 1.05, .62, const Color(0x8CFFFFFF), w * .005, w * .013, 2.4 - time * 6);
  }

  void _ring(
    Canvas canvas,
    double radius,
    double tilt,
    double roll,
    Color color,
    double width,
    double dot,
    double at, {
    bool glow = false,
  }) {
    final plane = view.clone()
      ..rotateZ(roll)
      ..rotateX(tilt);
    final r = radius * (.4 + .6 * grow);
    // z of a point on the ring, seen from the camera: negative is nearer.
    double depth(double a) => plane.entry(2, 0) * math.cos(a) * r + plane.entry(2, 1) * math.sin(a) * r;
    Offset point(double a) => MatrixUtils.transformPoint(plane, Offset(math.cos(a) * r, math.sin(a) * r));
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
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    if (glow) {
      canvas.drawPath(
        path,
        paint
          ..color = _gold.withValues(alpha: .20 * grow)
          ..strokeWidth = width * 4,
      );
    }
    canvas.drawPath(
      path,
      paint
        ..color = color.withValues(alpha: color.a * grow)
        ..strokeWidth = width,
    );
    if ((depth(at) < 0) == front) {
      canvas.drawCircle(point(at), dot * (1 - depth(at) / (w * 1.8)), Paint()..color = color.withValues(alpha: grow));
    }
  }

  @override
  bool shouldRepaint(_Rings old) => old.time != time || old.grow != grow || old.w != w;
}

/// The sign-in card: the app's 3D stage with its logo standing on it, a gold edge, and the form underneath.
///
/// The picture steps aside when there is little height (small phones, the keyboard is open), so the form stays in view.
class SignInCard extends StatefulWidget {
  const SignInCard({super.key, required this.child});
  final Widget child;

  static const minHeight = 640.0;

  @override
  State<SignInCard> createState() => _SignInCardState();
}

class _SignInCardState extends State<SignInCard> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  // A Scaffold hides the keyboard's height from its body, so it is read from the window itself.
  @override
  void didChangeMetrics() => setState(() {});

  @override
  Widget build(BuildContext context) {
    final window = View.of(context);
    final height = (window.physicalSize.height - window.viewInsets.bottom) / window.devicePixelRatio;
    return KPanel(
      padding: EdgeInsets.zero,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (height >= SignInCard.minHeight) const ExcludeSemantics(child: _SignInStage()),
          Padding(padding: const EdgeInsetsDirectional.all(AppSpacing.panel), child: widget.child),
        ],
      ),
    );
  }
}

class _SignInStage extends StatelessWidget {
  const _SignInStage();

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 200,
    child: CustomPaint(
      foregroundPainter: const _GoldEdge(),
      child: ClipPath(
        clipper: const _StageClip(),
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset(
              'assets/images/launch-signin.webp',
              fit: BoxFit.cover,
              alignment: const Alignment(0, .24),
              excludeFromSemantics: true,
            ),
            Align(
              alignment: const Alignment(0, -.42),
              child: SolidLogo(
                size: 100,
                transform: Matrix4.identity()
                  ..setEntry(3, 2, .0022)
                  ..rotateX(.08)
                  ..rotateY(.30),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

const _edge = 26.0;

void _curve(Path path, Size s) => path.quadraticBezierTo(s.width / 2, s.height + _edge * .8, 0, s.height - _edge);

class _StageClip extends CustomClipper<Path> {
  const _StageClip();
  @override
  Path getClip(Size size) {
    final path = Path()
      ..lineTo(size.width, 0)
      ..lineTo(size.width, size.height - _edge);
    _curve(path, size);
    return path..close();
  }

  @override
  bool shouldReclip(_StageClip old) => false;
}

class _GoldEdge extends CustomPainter {
  const _GoldEdge();
  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()..moveTo(size.width, size.height - _edge);
    _curve(path, size);
    canvas.drawPath(
      path,
      Paint()
        ..color = _gold
        ..style = PaintingStyle.stroke
        ..strokeWidth = 4,
    );
  }

  @override
  bool shouldRepaint(_GoldEdge old) => false;
}
