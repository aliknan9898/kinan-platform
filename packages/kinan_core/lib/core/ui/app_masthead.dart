import 'package:material_ui/material_ui.dart';

enum KinanSurface {
  shop('Shop', 0xff036747, 0xff02422e, Icons.shopping_bag_outlined),
  seller('Seller', 0xff48278c, 0xff2e185c, Icons.storefront_outlined),
  ship('Ship', 0xff10264d, 0xff081429, Icons.airplanemode_active_rounded),
  admin('Admin', 0xff172923, 0xff0f1c18, Icons.shield_outlined);

  const KinanSurface(this.name, this.primary, this.deep, this.icon);
  final String name;
  final int primary, deep;
  final IconData icon;
}

/// A flexible home header. Only decorative objects are positioned absolutely.
class AppMasthead extends StatelessWidget {
  const AppMasthead(this.surface, {super.key, required this.title, this.subtitle, this.action, this.route, this.tint});
  final KinanSurface surface;
  final String title;
  final String? subtitle;
  final Widget? action;
  final (String, String)? route;
  final Color? tint;
  static const gold = Color(0xffffbd00);
  @override
  Widget build(BuildContext context) {
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final start = rtl ? Alignment.topRight : Alignment.topLeft;
    final large = MediaQuery.textScalerOf(context).scale(16) > 23;
    return Padding(
      padding: const EdgeInsets.only(top: 6, bottom: 16),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(22),
          gradient: LinearGradient(begin: start, end: -start, colors: [tint ?? Color(surface.primary), Color(surface.deep)]),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(22),
          child: Stack(
            children: [
              PositionedDirectional(
                end: -80,
                top: -83,
                child: ExcludeSemantics(
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      for (final size in [270.0, 210.0, 150.0])
                        Container(
                          width: size,
                          height: size,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.white.withValues(alpha: .12)),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'KINAN  /  ${surface.name.toUpperCase()}',
                                textDirection: TextDirection.ltr,
                                style: const TextStyle(color: gold, fontSize: 12, letterSpacing: 1.6, fontWeight: FontWeight.w700),
                              ),
                              const SizedBox(height: 8),
                              Semantics(
                                header: true,
                                child: Text(
                                  title,
                                  style: const TextStyle(fontSize: 23, height: 1.3, fontWeight: FontWeight.w700, color: Colors.white),
                                ),
                              ),
                              if (subtitle?.isNotEmpty == true) ...[
                                const SizedBox(height: 5),
                                Text(subtitle!, style: const TextStyle(color: Color(0xfff0f3f1), height: 1.45, fontSize: 14)),
                              ],
                            ],
                          ),
                        ),
                        if (!large) ...[
                          const SizedBox(width: 12),
                          ExcludeSemantics(
                            child: Transform.rotate(
                              angle: surface == KinanSurface.ship ? (rtl ? -.8 : .8) : .12,
                              child: Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(19),
                                  color: Colors.white.withValues(alpha: .1),
                                  border: Border.all(color: Colors.white30),
                                ),
                                child: Icon(surface.icon, color: Colors.white, size: 34),
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    if (route case (final origin, final destination)) ...[
                      const SizedBox(height: 16),
                      Directionality(
                        textDirection: TextDirection.ltr,
                        child: Row(
                          children: [
                            Text(origin, style: routeType),
                            const SizedBox(width: 12),
                            const Icon(Icons.circle_outlined, color: gold, size: 14),
                            const Expanded(child: Divider(color: gold)),
                            const Icon(Icons.arrow_forward_rounded, color: gold, size: 20),
                            const SizedBox(width: 12),
                            Text(destination, style: routeType),
                          ],
                        ),
                      ),
                    ],
                    if (action != null) ...[const SizedBox(height: 16), Align(alignment: AlignmentDirectional.centerStart, child: action!)],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  static const routeType = TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 16);
}
