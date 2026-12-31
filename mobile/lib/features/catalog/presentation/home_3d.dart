// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../l10n/app_localizations.dart';
import '../catalog_module.dart';
import '../domain/product.dart';

/// The website's 3D home page (`public/assets/route-home3d.js`, `home3d.css`) in the app: the hero, the department
/// tiles and the three promises between the products.

/// The picture of each department (`DEPT_OBJECT` in public/assets/core.js).
const _departmentArt = {
  'home-kitchen': 'kitchen',
  'home-decor': 'home',
  'garden-outdoor': 'garden',
  'pets': 'pets',
  'beauty': 'beauty',
  'sports': 'sports',
  'electronics': 'tech',
  'phone': 'phone',
  'car': 'car',
  'baby-kids': 'kids',
  'toys': 'toys',
  'fashion': 'fashion',
  'tools-diy': 'tools',
  'office': 'office',
  'health-wellness': 'health',
  'travel': 'travel',
  'party-crafts': 'party',
  'gaming': 'gaming',
  'motorcycle': 'motorcycle',
  'auto-parts': 'autoparts',
  'bikes': 'bikes',
  'fishing': 'fishing',
  'music': 'music',
  'home-security': 'security',
  'appliances': 'appliances',
  'hardware': 'hardware',
  'home': 'home',
  'women': 'fashion',
  'men': 'fashion',
  'shoes_bags': 'fashion',
  'kids': 'kids',
};

/// The studio pictures the website shows first on the home page.
const _studio = {'home-decor', 'electronics', 'beauty', 'baby-kids', 'fashion', 'pets'};

/// The picture name of a department or category; a catalogue for one without its own.
String departmentArt(String id) => _departmentArt[id] ?? 'catalogue';

/// One picture of `assets/home/`, decoration only (the text beside it says the same). It is decoded at the size it is
/// shown at, so a page full of departments stays small in memory.
class HomeArt extends StatelessWidget {
  const HomeArt(this.name, {super.key, required this.height, this.width});
  final String name;
  final double height;
  final double? width;

  @override
  Widget build(BuildContext context) => Image.asset(
    'assets/home/$name.webp',
    width: width ?? height,
    height: height,
    cacheHeight: (height * MediaQuery.devicePixelRatioOf(context)).ceil(),
    fit: BoxFit.contain,
    excludeFromSemantics: true,
    errorBuilder: (_, _, _) => SizedBox(width: width ?? height, height: height),
  );
}

/// `.h3-hero`: the promise of the shop, one key to the products and the studio scene.
class HomeHero extends StatelessWidget {
  const HomeHero({super.key, required this.onStart});
  final VoidCallback onStart;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final type = KinanType.of(context);
    return LayoutBuilder(
      builder: (context, box) {
        final wide = box.maxWidth >= 600;
        // Large text takes the whole width: the picture gives way first.
        final picture = MediaQuery.textScalerOf(context).scale(16) / 16 < 1.6 && box.maxWidth >= 280;
        return Container(
          key: const Key('home.hero'),
          margin: const EdgeInsetsDirectional.only(top: 12, bottom: 8),
          padding: EdgeInsetsDirectional.fromSTEB(wide ? 28 : 16, 12, wide ? 28 : 10, 16),
          decoration: const BoxDecoration(
            borderRadius: BorderRadius.all(Radius.circular(20)),
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Color(0xFF016744), Color(0xFF013F29)],
            ),
            boxShadow: [
              BoxShadow(color: Color(0xFF02301F), offset: Offset(0, 4)),
              BoxShadow(color: Color(0x59172923), offset: Offset(0, 14), blurRadius: 22, spreadRadius: -10),
            ],
          ),
          child: Row(
            spacing: 10,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: 12,
                  children: [
                    Semantics(
                      header: true,
                      child: Text(
                        t.homeHeroTitle,
                        style: type.display(size: wide ? 28 : 20, color: Colors.white).copyWith(height: 1.3),
                      ),
                    ),
                    if (wide) Text(t.homeHeroBody, style: type.body(size: 15, color: Colors.white)),
                    KButton(
                      key: const Key('home.start'),
                      label: t.homeStart,
                      variant: KButtonVariant.gold,
                      look: const KActionLook('cart', KActionTone.yellow),
                      onPressed: onStart,
                    ),
                  ],
                ),
              ),
              if (picture) HomeArt('hero', height: wide ? 148 : 104, width: wide ? 195 : box.maxWidth * .38),
            ],
          ),
        );
      },
    );
  }
}

/// `.h3-depts`: up to eight departments as raised cards whose object stands out of the top edge; the rest stay one tap
/// away as chips.
class DepartmentTiles extends StatelessWidget {
  const DepartmentTiles({super.key, required this.departments, required this.lang});
  final List<StoreCollection> departments;
  final String lang;

  static const _max = 8;

  @override
  Widget build(BuildContext context) {
    // As on the website: studio pictures first, then the other departments that have an object.
    final sorted = [
      ...departments.where((d) => _studio.contains(d.id)),
      ...departments.where((d) => !_studio.contains(d.id) && _departmentArt.containsKey(d.id)),
      ...departments.where((d) => !_departmentArt.containsKey(d.id)),
    ];
    final rest = sorted.skip(_max).toList();
    void open(StoreCollection d) => Navigator.of(context).push(CatalogRoutes.collection(d.id));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        LayoutBuilder(
          builder: (context, box) {
            const gap = 12.0;
            // Rows stay full: 2 on a phone, 4 on an unfolded phone or tablet, 8 on a wide window.
            final cols = box.maxWidth < 560
                ? 2
                : box.maxWidth < 1040
                ? 4
                : 8;
            final w = (box.maxWidth - gap * (cols - 1)) / cols;
            return Wrap(
              spacing: gap,
              children: [for (final d in sorted.take(_max)) SizedBox(width: w, child: _tile(context, d, w, () => open(d)))],
            );
          },
        ),
        if (rest.isNotEmpty)
          Padding(
            padding: const EdgeInsetsDirectional.only(top: 12),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                spacing: 8,
                children: [
                  for (final d in rest) KChip(key: Key('dept.${d.id}'), label: d.nameFor(lang), selected: false, onTap: () => open(d)),
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _tile(BuildContext context, StoreCollection d, double w, VoidCallback open) {
    final k = context.k;
    final art = (w * .72).clamp(72.0, 132.0);
    return Semantics(
      button: true,
      child: Stack(
        alignment: Alignment.topCenter,
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.only(top: 38, bottom: 4),
            child: KRaised(
              radius: const BorderRadius.all(Radius.circular(20)),
              child: Material(
                color: k.surface,
                shape: RoundedRectangleBorder(
                  borderRadius: const BorderRadius.all(Radius.circular(20)),
                  side: BorderSide(color: k.line),
                ),
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  key: Key('dept.${d.id}'),
                  onTap: open,
                  child: Padding(
                    padding: EdgeInsetsDirectional.fromSTEB(8, art - 32, 8, 14),
                    child: Center(
                      child: Text(
                        d.nameFor(lang),
                        textAlign: TextAlign.center,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: KinanType.of(context).body(size: 15, weight: FontWeight.w700, height: 1.35),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
          IgnorePointer(child: HomeArt(departmentArt(d.id), height: art)),
        ],
      ),
    );
  }
}

/// `.h3-why`: what Kinan promises, between the products so endless scrolling cannot push it out of reach.
class PromiseBands extends StatelessWidget {
  const PromiseBands({super.key});

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    const gold = Color(0xFFFFBD00), goldInk = Color(0xFF172923);
    Widget band(String title, String body, String art, {bool filled = false}) => Container(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: filled ? gold : k.surface,
        borderRadius: const BorderRadius.all(Radius.circular(18)),
        border: filled ? null : Border.all(color: k.line),
        boxShadow: filled ? const [BoxShadow(color: Color(0xFFCC9700), offset: Offset(0, 4))] : k.raised,
      ),
      child: Row(
        spacing: 12,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 6,
              children: [
                Text(
                  title,
                  style: type.body(size: 16.5, weight: FontWeight.w700, height: 1.4, color: filled ? goldInk : k.ink),
                ),
                Text(body, style: type.body(size: 14, height: 1.5, color: filled ? goldInk : k.muted)),
              ],
            ),
          ),
          HomeArt(art, height: 64),
        ],
      ),
    );
    final all = [
      band(t.homePriceTitle, t.homePriceBody, 'price', filled: true),
      band(t.homeCartTitle, t.homeCartBody, 'cart'),
      band(t.homeTrackTitle, t.homeTrackBody, 'track'),
    ];
    return Padding(
      key: const Key('home.promises'),
      padding: const EdgeInsetsDirectional.symmetric(vertical: 10),
      child: LayoutBuilder(
        builder: (context, box) => box.maxWidth < 760
            ? Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 14, children: all)
            : IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  spacing: 14,
                  children: [for (final b in all) Expanded(child: b)],
                ),
              ),
      ),
    );
  }
}
