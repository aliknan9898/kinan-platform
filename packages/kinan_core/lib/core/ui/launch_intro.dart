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
/// It continues the system splash (same plain colour, logo in the centre): the app colour opens from behind the logo,
/// the logo turns in 3D, the name appears, then it fades onto the app. The app is built and loads underneath from the
/// first frame, so nothing waits for it. A tap skips it; with "reduce motion" it is a short still picture.
class LaunchIntro extends StatefulWidget {
  const LaunchIntro({super.key, required this.brand, required this.child, this.logo = 'assets/images/launch.png'});

  final LaunchBrand brand;
  final String logo;
  final Widget child;

  static const duration = Duration(milliseconds: 1800);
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
              child: AnimatedBuilder(animation: _clock, builder: (context, _) => _frame()),
            ),
          ),
        ),
    ],
  );

  Widget _frame() {
    final brand = widget.brand;
    final open = _still ? 1.0 : _part(.06, .42, Curves.easeInOutCubic);
    final turn = _still ? 1.0 : _part(.08, .56, Curves.easeOutBack);
    final name = _still ? 1.0 : _part(.40, .62);
    final line = _still ? 1.0 : _part(.52, .80, Curves.easeInOutCubic);
    final leave = _part(_fadeFrom, 1, Curves.easeInCubic);
    // The logo swings round once, tilted a little, and settles flat facing the reader.
    final logo = Matrix4.identity()
      ..setEntry(3, 2, .0016)
      ..rotateX((1 - turn) * .22)
      ..rotateY(_still || _clock.value < .08 ? 0 : (1 - turn) * -math.pi / 2.2);

    return Opacity(
      opacity: 1 - leave,
      child: Transform.scale(
        scale: 1 + (_still ? 0 : leave * .08),
        child: CustomPaint(
          painter: _Stage(brand, open),
          child: Center(
            child: Stack(
              clipBehavior: Clip.none,
              alignment: Alignment.center,
              children: [
                Transform(
                  alignment: Alignment.center,
                  transform: logo,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: brand.splash,
                      borderRadius: const BorderRadius.all(Radius.circular(32)),
                      boxShadow: [BoxShadow(color: Color.fromRGBO(0, 0, 0, .30 * open), blurRadius: 34, offset: const Offset(0, 18))],
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(10),
                      child: Image.asset(widget.logo, width: 112, height: 112, filterQuality: FilterQuality.medium),
                    ),
                  ),
                ),
                Positioned(
                  top: 160,
                  child: Opacity(
                    opacity: name,
                    child: Transform.translate(
                      offset: Offset(0, 16 * (1 - name)),
                      child: Column(
                        children: [
                          Text(
                            '${brand.first} ${brand.second}',
                            textScaler: TextScaler.noScaling,
                            style: const TextStyle(
                              fontFamily: KinanFonts.display,
                              fontFamilyFallback: KinanFonts.bodyFallback,
                              fontWeight: FontWeight.w700,
                              fontSize: 30,
                              height: 1.2,
                              letterSpacing: -.4,
                              color: Color(0xFFFFFFFF),
                              decoration: TextDecoration.none,
                            ),
                          ),
                          const SizedBox(height: 12),
                          Container(
                            width: 84 * line,
                            height: 4,
                            decoration: const BoxDecoration(color: Color(0xFFFFBD00), borderRadius: BorderRadius.all(Radius.circular(2))),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The splash colour, with the app colour opening from the centre.
class _Stage extends CustomPainter {
  const _Stage(this.brand, this.open);
  final LaunchBrand brand;
  final double open;

  @override
  void paint(Canvas canvas, Size size) {
    final all = Offset.zero & size;
    canvas.drawRect(all, Paint()..color = brand.splash);
    if (open <= 0) return;
    final center = all.center;
    final light = Color.lerp(brand.color, const Color(0xFFFFFFFF), .16)!;
    canvas.drawCircle(
      center,
      open * (all.longestSide / 2 + all.shortestSide / 2),
      Paint()..shader = RadialGradient(colors: [light, brand.color], stops: const [0, .75]).createShader(Rect.fromCircle(center: center, radius: all.longestSide / 2)),
    );
  }

  @override
  bool shouldRepaint(_Stage old) => old.open != open || old.brand != brand;
}
