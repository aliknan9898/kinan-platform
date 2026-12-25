// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';
import 'kinan_ui.dart';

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

/// The sign-in card (pictures: scripts/launch-scenes/art.py): the app's 3D stage with its logo standing on it, a gold edge, and the form underneath.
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
    height: 212,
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
              alignment: const Alignment(0, .1),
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
