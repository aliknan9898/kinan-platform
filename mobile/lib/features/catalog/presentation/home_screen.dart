// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../catalog_module.dart';
import '../domain/product.dart';
import 'catalog_screens.dart';
import 'product_tile.dart';

/// The shop's first page (`home()` in public/shop.html, no search): campaign band, today's deals, departments and
/// their aisles, category chips, then every product with sort / price filters and endless scrolling. Open to guests
/// (App Store Guideline 5.1.1).
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final cfg = ref.watch(storeConfigProvider).value;
    final home = cfg?.home ?? const MobileHome();
    final banner = home.banner(lang);
    final depts = cfg?.departments ?? const <StoreCollection>[];
    final country = ref.watch(deviceCountryProvider);
    return StorePage(
      child: CatalogFeedView(
        base: CatalogQuery(sort: home.sort),
        title: t.allProducts,
        onRefresh: () async {
          ref.invalidate(storeConfigProvider);
          ref.invalidate(categoriesProvider);
        },
        emptyTitle: country != null ? t.noProductsCountry : t.newProductsSoon,
        emptyMessage: country != null ? null : t.newProductsSoonBody,
        header: [
          if (banner.isNotEmpty)
            SliverToBoxAdapter(
              child: _HeroBanner(
                text: banner,
                color: home.color,
                // "Shop now" only when there is something to open: today's deals or a live campaign.
                onShop: (home.deals && cfg?.deals != null) || (home.campaign && (cfg?.campaign?.live ?? false))
                    ? () => Navigator.of(context).push(CatalogRoutes.deals())
                    : null,
              ),
            ),
          if (home.campaign && cfg?.campaign != null) SliverToBoxAdapter(child: _CampaignBand(campaign: cfg!.campaign!)),
          if (home.deals && cfg?.deals != null) SliverToBoxAdapter(child: _DealsShelf(deals: cfg!.deals!)),
          if (home.departments && depts.isNotEmpty) ...[
            SliverToBoxAdapter(child: KSectionHead(t.shopByDepartment)),
            SliverToBoxAdapter(
              child: _Departments(departments: depts, lang: lang),
            ),
            for (final d in depts.take(4))
              SliverToBoxAdapter(
                child: _Aisle(department: d, lang: lang),
              ),
          ],
          if (home.categories)
            const SliverToBoxAdapter(
              child: Padding(padding: EdgeInsetsDirectional.only(top: 8), child: CategoryChips()),
            ),
        ],
      ),
    );
  }
}

/// Hero banner (redesign): the admin's banner text on a gradient of the configured colour, a marigold "Shop now" when
/// there are deals to open, and a decorative bag on the end side.
class _HeroBanner extends StatelessWidget {
  const _HeroBanner({required this.text, required this.color, this.onShop});
  final String text;
  final String color;
  final VoidCallback? onShop;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final base = switch (color) {
      'blue' => const Color(0xFF174582),
      'plum' => const Color(0xFF672957),
      _ => const Color(0xFF006448),
    };
    final rtl = Directionality.of(context) == TextDirection.rtl;
    return Container(
      key: const Key('home.banner'),
      margin: const EdgeInsetsDirectional.symmetric(vertical: 8),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: AppRadius.lg,
        gradient: LinearGradient(
          begin: rtl ? Alignment.centerRight : Alignment.centerLeft,
          end: rtl ? Alignment.centerLeft : Alignment.centerRight,
          colors: [base, Color.lerp(base, Colors.white, .28)!],
        ),
      ),
      child: Stack(
        children: [
          PositionedDirectional(
            end: -18,
            bottom: -22,
            child: ExcludeSemantics(child: Icon(Icons.shopping_bag_outlined, size: 132, color: Colors.white.withValues(alpha: .16))),
          ),
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(18, 18, 18, 18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsetsDirectional.only(end: 72),
                  child: Text(text, style: type.display(size: 20, color: Colors.white)),
                ),
                if (onShop != null) ...[
                  const SizedBox(height: 14),
                  Material(
                    color: k.marigold,
                    shape: const StadiumBorder(),
                    clipBehavior: Clip.antiAlias,
                    child: InkWell(
                      key: const Key('home.banner.shop'),
                      onTap: onShop,
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: AppSpacing.tapTarget - 8),
                        child: Padding(
                          padding: const EdgeInsetsDirectional.symmetric(horizontal: 18, vertical: 10),
                          child: Text(
                            t.shopNow,
                            style: type.body(size: 14, weight: FontWeight.w700, color: k.marigoldInk, height: 1.2),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// `.camp-band`: black band with the campaign, its biggest discount and the time left; opens today's deals.
class _CampaignBand extends StatelessWidget {
  const _CampaignBand({required this.campaign});
  final CampaignInfo campaign;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final ends = campaign.ends;
    final band = Container(
      margin: const EdgeInsetsDirectional.only(top: 10, bottom: 16),
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 18, vertical: 16),
      decoration: const BoxDecoration(color: Color(0xFF111111), borderRadius: BorderRadius.all(Radius.circular(16))),
      child: Wrap(
        alignment: WrapAlignment.spaceBetween,
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 14,
        runSpacing: 10,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                '🖤 ${campaign.nameFor(lang).toUpperCase()}',
                style: type.body(size: 13, weight: FontWeight.w700, color: const Color(0xFFF6C453)),
              ),
              const SizedBox(height: 3),
              Text(
                campaign.live ? t.campaignUpTo(campaign.maxPct) : t.campaignSoon(campaign.maxPct),
                style: type.body(size: 19, weight: FontWeight.w700, color: Colors.white, height: 1.3),
              ),
              if (campaign.live && ends != null)
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text('${t.endsIn} ', style: type.body(size: 13.5, color: const Color(0xFFD9D9D9))),
                    Countdown(until: ends, dark: true),
                  ],
                ),
            ],
          ),
          if (campaign.live)
            Container(
              padding: const EdgeInsetsDirectional.symmetric(horizontal: 18, vertical: 10),
              decoration: const BoxDecoration(color: Color(0xFFF6C453), borderRadius: AppRadius.pill),
              child: Text(
                t.shopTheSale,
                style: type.body(weight: FontWeight.w700, color: const Color(0xFF111111), height: 1.2),
              ),
            ),
        ],
      ),
    );
    if (!campaign.live) return band;
    return Semantics(
      button: true,
      child: GestureDetector(onTap: () => Navigator.of(context).push(CatalogRoutes.deals()), child: band),
    );
  }
}

/// "🔥 Today's deals" with the countdown and "See all →", then a strip of the deal products.
class _DealsShelf extends ConsumerWidget {
  const _DealsShelf({required this.deals});
  final DealsInfo deals;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final items = ref.watch(dealsProductsProvider);
    final ends = deals.ends;
    if (items.value?.isEmpty ?? false) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: 18, bottom: 4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          KSectionHead(
            '🔥 ${t.todaysDeals}',
            trailing: ends == null
                ? null
                : Padding(
                    padding: const EdgeInsetsDirectional.only(end: 10),
                    child: Countdown(until: ends),
                  ),
            action: '${t.seeAll} →',
            onAction: () => Navigator.of(context).push(CatalogRoutes.deals()),
          ),
          switch (items) {
            AsyncData(:final value) => ProductStrip(products: value.take(12).toList()),
            AsyncError() => const SizedBox.shrink(),
            _ => const _StripSkeleton(),
          },
        ],
      ),
    );
  }
}

class _StripSkeleton extends StatelessWidget {
  const _StripSkeleton();

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, c) {
      final w = (c.maxWidth * .42).clamp(150.0, 260.0);
      return SizedBox(
        height: w,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: 4,
          separatorBuilder: (_, _) => const SizedBox(width: 12),
          itemBuilder: (_, _) => SizedBox(width: w, child: const KSkeleton(aspectRatio: 1)),
        ),
      );
    },
  );
}

/// `.depts`: department tiles (round photo or emoji, name, product count), at least 80 wide.
class _Departments extends StatelessWidget {
  const _Departments({required this.departments, required this.lang});
  final List<StoreCollection> departments;
  final String lang;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    return LayoutBuilder(
      builder: (context, c) {
        final wide = c.maxWidth >= 760;
        final gap = wide ? 12.0 : 8.0;
        final cols = ((c.maxWidth + gap) / ((wide ? 110 : 80) + gap)).floor().clamp(1, 12);
        final w = (c.maxWidth - gap * (cols - 1)) / cols;
        return Padding(
          padding: const EdgeInsetsDirectional.only(top: 10, bottom: 6),
          child: Wrap(
            spacing: gap,
            runSpacing: gap,
            children: [
              for (final d in departments)
                SizedBox(
                  width: w,
                  child: Material(
                    color: k.surface,
                    shape: RoundedRectangleBorder(
                      borderRadius: AppRadius.lg,
                      side: BorderSide(color: k.line),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: InkWell(
                      key: Key('dept.${d.id}'),
                      onTap: () => Navigator.of(context).push(CatalogRoutes.collection(d.id)),
                      child: Padding(
                        padding: const EdgeInsetsDirectional.fromSTEB(4, 10, 4, 8),
                        child: Column(
                          spacing: 5,
                          children: [
                            ClipOval(
                              child: SizedBox.square(
                                dimension: 48,
                                child: d.image != null
                                    ? NetImage(d.image, decodeWidth: 48)
                                    : ColoredBox(
                                        color: k.chip,
                                        child: Center(child: Text(d.emoji ?? '', style: const TextStyle(fontSize: 26))),
                                      ),
                              ),
                            ),
                            Text(
                              d.nameFor(lang),
                              textAlign: TextAlign.center,
                              maxLines: 3,
                              style: type.body(size: 11.5, weight: FontWeight.w600, height: 1.2),
                            ),
                            Text('${d.count}', style: type.body(size: 11, color: k.muted, height: 1.2)),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

/// `section.aisle`: a department's newest products in a strip, "See all →" opens the department. Hidden when empty.
class _Aisle extends ConsumerWidget {
  const _Aisle({required this.department, required this.lang});
  final StoreCollection department;
  final String lang;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final feed = ref.watch(catalogFeedProvider(CatalogQuery(collection: department.id, limit: 12)));
    if (feed.total != null && feed.items.isEmpty) return const SizedBox.shrink();
    if (feed.error != null && feed.items.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: 18, bottom: 4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          KSectionHead(
            '${department.emoji ?? ''} ${department.nameFor(lang)}'.trim(),
            action: '${t.seeAll} →',
            onAction: () => Navigator.of(context).push(CatalogRoutes.collection(department.id)),
          ),
          if (feed.firstLoad) const _StripSkeleton() else ProductStrip(products: feed.items),
        ],
      ),
    );
  }
}
