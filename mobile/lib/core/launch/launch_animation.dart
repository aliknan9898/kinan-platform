// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../l10n/app_localizations.dart';
import '../deep_link/deep_link_providers.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import '../ui/kinan_ui.dart';
import 'launch_motion.dart';

/// The opening animation over the app: it starts from the native launch screen's logo, products drop into the bag, the
/// brand colour fills the screen, and the logo lands on the top bar's own logo.
///
/// The app below is mounted and loading from the first frame; this layer only covers it. A tap, a link that opens a page
/// and the end of the animation all remove it. With "reduce motion" or a screen reader it never shows.
class LaunchAnimation extends ConsumerStatefulWidget {
  const LaunchAnimation({super.key});

  @override
  ConsumerState<LaunchAnimation> createState() => _LaunchAnimationState();
}

class _LaunchAnimationState extends ConsumerState<LaunchAnimation> with SingleTickerProviderStateMixin {
  late final LaunchMotion _motion = ref.read(launchMotionProvider);
  late final Ticker _ticker = createTicker(_tick);
  Duration _last = Duration.zero;

  /// Clock of the animation, time spent waiting for data, and progress of the way out (null: not leaving yet).
  double _time = 0, _held = 0;
  double? _exit;
  bool _ready = false, _done = false;

  /// Centre of the top bar's logo; null while leaving means fade out.
  Offset? _target;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_done || _ticker.isActive) return;
    if (_motion == LaunchMotion.none || MediaQuery.disableAnimationsOf(context) || MediaQuery.accessibleNavigationOf(context)) {
      _done = true;
      return;
    }
    unawaited(
      // Data that failed counts as ready: the shop shows its own error state.
      ref.read(launchReadyProvider).then<void>((_) => _ready = true, onError: (Object _) => _ready = true),
    );
    unawaited(_ticker.start());
  }

  @override
  void dispose() {
    _ticker.dispose();
    super.dispose();
  }

  void _tick(Duration elapsed) {
    // Start-up frames can be slow: a long frame moves the animation by one step only, so nothing is skipped.
    final dt = math.min(.05, (elapsed - _last).inMicroseconds / Duration.microsecondsPerSecond);
    _last = elapsed;
    final exit = _exit;
    if (exit == null) {
      if (ref.read(navigatorKeyProvider).currentState?.canPop() ?? false) {
        _leave(land: false); // a link or a notification opened a page
      } else if (_time < LaunchTimes.complete(_motion)) {
        _time += dt;
      } else if (!_ready && _held < LaunchTimes.maxHold) {
        _held += dt;
      } else {
        _leave(land: true);
      }
    } else if (exit >= 1) {
      _ticker.stop();
      _done = true;
    } else {
      _exit = math.min(1, exit + dt / (_target == null ? LaunchTimes.fade : LaunchTimes.land));
    }
    setState(() {});
  }

  void _leave({required bool land}) {
    _target = land ? _brandLogo() : null;
    _exit = 0;
  }

  void _skip() {
    if (_exit == null) setState(() => _leave(land: false));
  }

  /// The logo of the topmost [KBrand] under this layer (the home top bar, or the onboarding on a fresh install).
  Offset? _brandLogo() {
    final self = context.findRenderObject();
    Element? stack;
    context.visitAncestorElements((e) {
      if (e.widget is Stack) stack = e;
      return stack == null;
    });
    RenderBox? logo;
    void findLogo(Element e) {
      final box = e.widget is ClipRRect ? e.renderObject : null;
      if (box is RenderBox) {
        logo = box;
      } else {
        e.visitChildren(findLogo);
      }
    }

    void findBrand(Element e) => e.widget is KBrand ? e.visitChildren(findLogo) : e.visitChildren(findBrand);
    stack?.visitChildren(findBrand);
    final box = logo;
    if (self is! RenderBox || box == null || !box.attached || !box.hasSize) return null;
    final centre = self.globalToLocal(box.localToGlobal(box.size.center(Offset.zero)));
    return (Offset.zero & self.size).contains(centre) ? centre : null;
  }

  @override
  Widget build(BuildContext context) {
    if (_done) return const SizedBox.shrink();
    final t = AppLocalizations.of(context);
    final hour = DateTime.now().hour;
    final greeting = _held > 1
        ? t.launchWait
        : hour >= 4 && hour < 12
        ? t.launchGoodMorning
        : hour >= 12 && hour < 18
        ? t.launchGoodAfternoon
        : t.launchGoodEvening;
    final f = LaunchFrame(motion: _motion, time: _time, held: _held, exit: _exit, target: _target, platform: Theme.of(context).platform);
    return ExcludeSemantics(
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: (f.flooded ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark).copyWith(
          statusBarColor: Colors.transparent,
          systemNavigationBarColor: Colors.transparent,
          systemNavigationBarContrastEnforced: false,
        ),
        child: GestureDetector(
          key: const Key('launch'),
          behavior: HitTestBehavior.opaque,
          onTap: _skip,
          child: Opacity(
            opacity: f.opacity,
            child: LayoutBuilder(
              builder: (context, box) {
                final centre = box.biggest.center(Offset.zero);
                return Stack(
                  children: [
                    if (!f.revealing && !f.flooded) const Positioned.fill(child: ColoredBox(color: Colors.white)),
                    if (_motion == LaunchMotion.full && !f.flooded)
                      for (final (i, name) in const ['tech', 'beauty', 'kids'].indexed)
                        if (f.product(i, centre) case final p?)
                          Positioned(
                            left: p.at.dx - 46,
                            top: p.at.dy - 46,
                            child: Transform.rotate(
                              angle: p.angle,
                              child: Image.asset(
                                'assets/images/launch-$name.webp',
                                width: 92,
                                height: 92,
                                errorBuilder: (_, _, _) => const SizedBox.shrink(),
                              ),
                            ),
                          ),
                    Positioned.fill(child: CustomPaint(painter: _LaunchPainter(f))),
                    PositionedDirectional(
                      start: 24,
                      end: 24,
                      top: centre.dy + 156,
                      child: Column(
                        children: [
                          _word(
                            'KINAN',
                            f.name,
                            const TextStyle(fontFamily: KinanFonts.display, fontWeight: FontWeight.w700, fontSize: 40, letterSpacing: -1.2),
                          ),
                          const SizedBox(height: 4),
                          _word(greeting, f.greeting, KinanType.of(context).body(size: 20, weight: FontWeight.w600)),
                        ],
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
  }

  Widget _word(String text, double shown, TextStyle style) => Opacity(
    opacity: shown * _wordsLeft,
    child: Transform.translate(
      offset: Offset(0, 26 * (1 - shown)),
      child: Text(
        text,
        textAlign: TextAlign.center,
        textScaler: TextScaler.noScaling,
        style: style.copyWith(color: Colors.white, height: 1.3, decoration: TextDecoration.none),
      ),
    ),
  );

  double get _wordsLeft => _target == null ? 1 : 1 - _unit((_exit ?? 0) / .25);
}

double _unit(double x) => x.clamp(0, 1).toDouble();
double _mix(double a, double b, double k) => a + (b - a) * k;
double _out(double x) => 1 - math.pow(1 - x, 3).toDouble();
double _inOut(double x) => x < .5 ? 4 * x * x * x : 1 - math.pow(2 - 2 * x, 3) / 2;
double _back(double x) => x <= 0
    ? 0
    : x >= 1
    ? 1
    : 1 + 2.7 * math.pow(x - 1, 3) + 1.7 * math.pow(x - 1, 2);

/// Every position of one frame, from the clock alone (no state of its own), so any moment can be drawn or tested.
@immutable
class LaunchFrame {
  const LaunchFrame({
    required this.motion,
    required this.time,
    this.held = 0,
    this.exit,
    this.target,
    this.platform = TargetPlatform.android,
  });

  final LaunchMotion motion;
  final double time, held;
  final double? exit;
  final Offset? target;
  final TargetPlatform platform;

  /// Logo scale (512-unit artwork) while the animation plays, and on the 32-point top-bar logo.
  static const _scale = .52, _landed = .0678;
  static const _drops = [(from: -50.0, to: -34.0, turn: 10.0), (from: 40.0, to: 36.0, turn: -12.0), (from: -30.0, to: 0.0, turn: 8.0)];

  double _phase(double a, double b) => _unit((time - a) / (b - a));
  double get _floodAt => LaunchTimes.flood(motion);

  /// Leaving towards the top bar (otherwise the layer fades).
  bool get revealing => exit != null && target != null;
  double get _leaving => revealing ? exit! : 0;
  double get _flight => _inOut(_unit(_leaving / .74));
  double get opacity => exit != null && target == null ? 1 - exit! : 1;

  /// The brand colour covers the whole screen.
  bool get flooded => revealing || _phase(_floodAt, _floodAt + .42) >= 1;

  double get name => _out(_phase(_floodAt + .2, _floodAt + .53));
  double get greeting => _out(_phase(_floodAt + .34, _floodAt + .66));

  Offset centre(Offset middle) => revealing ? Offset.lerp(middle, target, _flight)! - Offset(0, math.sin(_flight * math.pi) * 26) : middle;

  /// The colour field is a circle: it grows out of the bag and closes into the top-bar logo.
  Offset fieldCentre(Offset middle) => revealing ? Offset.lerp(middle, target, _flight)! : middle;
  double fieldRadius(double full) =>
      revealing ? _mix(full, 0, _inOut(_unit(_leaving / .96))) : full * _inOut(_phase(_floodAt, _floodAt + .42));

  /// The native launch screen draws the logo at 128 dp (iOS, Android 11) or 288 dp (Android 12 and later).
  double get scale {
    final native = platform == TargetPlatform.iOS ? .25 : .5625;
    final grown = _mix(native, _scale, _out(_phase(0, .3))) * (1 + .07 * math.sin(_phase(_floodAt, _floodAt + .5) * math.pi));
    return _mix(grown, _landed, _flight);
  }

  /// 0: the bag is closed (handle on, wave at rest); 1: open for the products.
  double get _open => motion != LaunchMotion.full ? 0 : _out(_phase(0, .16));
  double get handle => time < .5 ? 1 - _open : _back(_phase(1, 1.28));
  double get wave => time < .5 ? 1 - _open : _out(_phase(.92, 1.24));

  /// The bag gives a little each time a product lands.
  double get squash {
    var s = 0.0;
    for (var i = 0; i < _drops.length; i++) {
      s += math.sin(_unit((time - .56 - i * .18) / .16) * math.pi);
    }
    return motion == LaunchMotion.full ? s : 0;
  }

  /// The waiting movement: the handle breathes and the wave rolls until the data is there.
  double get breath => math.sin(held * 4.2);
  double get clock => time + held;
  double get rise => _out(_phase(_floodAt + .1, _floodAt + .65));
  double get sink => math.pow(_leaving, 3).toDouble();

  /// White plate of the top-bar logo.
  double get plate => _unit((_leaving - .45) / .2);

  ({Offset at, double angle})? product(int i, Offset middle) {
    final u = _phase(.18 + i * .18, .56 + i * .18);
    if (u <= 0 || u >= .97) return null;
    final d = _drops[i];
    final y = _mix(-60, middle.dy - 14, u * u * u * .6 + u * .4);
    return (at: Offset(middle.dx + d.to, y), angle: _mix(d.from, d.turn, u) * math.pi / 180);
  }
}

class _LaunchPainter extends CustomPainter {
  const _LaunchPainter(this.f);
  final LaunchFrame f;

  static final _tile = RRect.fromLTRBR(72, 89, 439, 469, const Radius.circular(98));
  static final _k = _shape(_kOutline);
  static final _rim = _shape(_rimOutline);
  static final _wave = _shape(_waveOutline);
  static final _handle = _shape(_handleOutline);

  static Path _shape(String outline) => Path()
    ..addPolygon([
      for (final p in outline.split('L'))
        if (p.split(' ') case [final x, final y]) Offset(double.parse(x), double.parse(y)),
    ], true);

  @override
  void paint(Canvas canvas, Size size) {
    final middle = size.center(Offset.zero);
    final jade = Paint()..color = AppColors.jade;
    final gold = Paint()..color = const Color(0xFFFFBD00);
    final white = Paint()..color = Colors.white;

    final radius = f.fieldRadius(size.longestSide);
    if (radius > 0) {
      final field = Rect.fromCircle(center: f.fieldCentre(middle), radius: radius);
      canvas.drawOval(field, jade);
      if (f.rise > 0) {
        canvas.save();
        canvas.clipPath(Path()..addOval(field));
        final drop = (1 - f.rise) * 300 + f.sink * 260;
        final faint = Paint()..color = const Color(0x73FFBD00);
        canvas.drawPath(_sea(size, size.height * .81 + drop, 1 - f.clock * 2.4, 11), faint);
        canvas.drawPath(_sea(size, size.height * .836 + drop, f.clock * 3.2, 9), gold);
        canvas.restore();
      }
    }

    final at = f.centre(middle);
    canvas.save();
    canvas.translate(at.dx, at.dy);
    canvas.scale(f.scale * (1 + .06 * f.squash), f.scale * (1 - .09 * f.squash));
    canvas.translate(-256, -256);
    if (f.plate > 0) {
      final plate = Paint()..color = Colors.white.withValues(alpha: f.plate);
      canvas.drawRRect(RRect.fromLTRBR(20, 20, 492, 492, const Radius.circular(118)), plate);
    }
    canvas.drawRRect(_tile, jade);
    canvas.drawPath(_rim, white);
    canvas.save();
    canvas.clipRRect(_tile);
    canvas.translate((1 - f.wave) * -60, (1 - f.wave) * 150 + f.breath * 3);
    canvas.drawPath(_wave, gold);
    canvas.restore();
    canvas.drawPath(_k, white);
    if (f.handle > 0) {
      canvas.translate(0, (1 - f.handle) * -170 + 158);
      canvas.scale(1, 1 + f.breath * .05);
      canvas.translate(0, -158);
      canvas.drawPath(_handle, Paint()..color = const Color(0xFFFFBD00).withValues(alpha: _unit(f.handle * 3)));
    }
    canvas.restore();
  }

  Path _sea(Size size, double y, double phase, double height) {
    final path = Path()..moveTo(0, size.height + 400);
    for (var x = 0.0; x <= size.width + 14; x += 14) {
      path.lineTo(x, y + (size.width - x) * .16 + math.sin(x / 62 + phase) * height);
    }
    return path
      ..lineTo(size.width + 14, size.height + 400)
      ..close();
  }

  @override
  bool shouldRepaint(_LaunchPainter old) => true;
}

// The logo's shapes, traced from the 512-pixel icon (public/assets/icon-512.png).
const _kOutline =
    '196 200.9L194.3 203.8L148.3 382L147.8 385.5L148.7 388.1L150.2 389.2L153 389.8L197.2 389.8L199.8 389.2L201.6 387.9L202.6 386.2L223.2 310.3L224 309.9L225 310.5L276.9 388L278.8 389.7L281.2 390.5L284 390.1L308.8 380.2L329.7 371.1L330.6 370L331 368.5L329.8 365.2L282.6 296.2L281.8 294.5L282.4 293.2L351.4 216.2L352.4 214.2L351.9 212L348.5 210.5L310.5 200.5L307.5 200.2L305.5 200.8L303.2 202.8L232.1 282.2L230.6 283.2L230.1 282.7L250.2 205.2L250.3 202.2L248.7 200.3L246.2 199.8L199.2 199.8L197.5 200.1';
const _rimOutline =
    '113.4 191.5L110.4 203L108.4 215.2L102.4 262.5L102.3 265.7L113.8 217.2L116.7 208.5L119.6 202L123.3 195.5L130 187.5L137 181.9L141.8 179.1L146.8 176.9L154 174.8L160.8 173.8L356.2 173.8L362 174.6L369.5 177.3L374 180L380.7 185.5L387.4 194L389.7 198.2L392.9 205.8L395.9 216.8L399.1 232.5L410.4 298L410.8 298.7L409.5 277.2L404.5 217.5L402.6 199.5L400.5 190.2L398.1 183.8L394.6 176.8L391.8 172.5L386.2 165.8L377.8 158.6L373 155.8L367.2 153.4L359.5 151.4L353.8 150.8L336.3 150.8L336 151.5L337.1 154.8L337.1 158.2L335.8 161.8L334.1 164.2L331.8 166.5L327.5 168.9L324.5 169.5L321 169.5L318.2 169.1L315 167.6L313 166L310.2 162.8L308.7 159.5L308.3 156.8L308.7 153.8L309.6 151.5L309 150.8L202.5 150.8L201.7 151.3L202.9 155.2L202.9 157.2L201.7 161.5L199.7 164.5L197.2 166.7L194 168.6L191.2 169.4L186.8 169.5L184 169L180.8 167.6L177.8 165.2L175.9 163L174.6 160.5L173.8 156.8L174.3 154L175.4 151.5L175.2 150.9L168.2 150.8L161.5 151.4L153.5 153.3L145.8 156.2L137.8 160.6L130.8 165.9L126.5 170L121.1 176.8L116.3 184.8';
const _waveOutline =
    '412.2 315.1L404.8 328.2L399.8 335.5L394.6 342L381.8 355.5L373 363.4L357.2 375.5L342 385.6L329.5 392.8L308.5 403.2L285 413.1L260.2 422.1L241.5 428L215.2 435L196.8 439.1L169.5 444.1L147.2 447L121.8 449L120.3 449.4L129.5 452.2L138.5 454.4L156.2 456L327.2 456L334.5 455.4L344.2 453.4L354.2 450.4L361 447.5L368 443.8L375.6 438.9L381 434.6L386.6 429.3L394.2 420.2L397.9 414.8L402 407.5L405.4 400L410.3 384.5L412.5 370.8L413.2 358.2';
const _handleOutline =
    '190.6 87.8L186.4 98.8L183.5 107.8L180.4 122L179 135.8L179 155.2L179.9 159.2L181.1 160.9L183.2 162.7L187.5 164.2L190.5 164L194.5 162L196 160.5L197.2 158.5L197.8 156L197.8 138.2L198.9 126L200.8 115.8L202.7 108.5L206.6 98L210.6 90L215.2 83L219.7 77.2L225 71.8L233.5 65.4L239.5 62.4L243.5 61L248 59.9L254 59.2L261.2 59.7L266.5 60.8L275.2 64.3L282 68.5L285.8 71.8L294.5 81.5L300.6 90.5L303 95.2L306.9 104.5L310 115L311.9 124.5L313 133.8L313.2 155.2L314.1 159L315.4 160.9L317.3 162.6L319.8 163.7L322.2 164.2L324.5 164.1L327.2 163L329.2 161.6L330.9 159.5L332 156L332.2 140.5L331.1 125.8L329.4 115.5L327.2 106.8L320.7 88.5L315.3 78.8L311.2 72.8L305.8 66L297 57.4L288 50.9L281.5 47.6L276.2 45.4L270 43.6L259 42L251.8 42L244.2 42.9L238.5 44.3L232.8 46.2L226.8 48.8L220.5 52.4L214.8 56.6L209.8 61L205 66L196.7 77';
