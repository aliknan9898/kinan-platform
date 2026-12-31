// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_icons.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../catalog_module.dart';
import '../domain/product.dart';
import 'home_3d.dart';
import 'product_tile.dart';

/// A storefront page: the website's header on top, the page below.
class StorePage extends StatelessWidget {
  const StorePage({super.key, required this.child, this.query = ''});
  final Widget child;
  final String query;

  @override
  Widget build(BuildContext context) => Scaffold(
    body: Column(
      children: [
        StoreTopBar(query: query),
        Expanded(child: child),
      ],
    ),
  );
}

/// The product list of the website's catalogue pages: section title, the sort / price toolbar, the product grid that
/// loads the next 24 products well before the end (endless scrolling), empty and error states. [header] slivers come
/// first (bands, chips, hero).
class CatalogFeedView extends ConsumerStatefulWidget {
  const CatalogFeedView({
    super.key,
    required this.base,
    required this.title,
    this.header = const [],
    this.footer = const [],
    this.trailing,
    this.toolbar = true,
    this.emptyTitle,
    this.emptyMessage,
    this.emptyAction,
    this.onRefresh,
    this.titleKey,
    this.showTitle = true,
    this.midway,
  });

  /// Filters of the page (search text, category, collection, shop); the toolbar adds sort and price range.
  final CatalogQuery base;
  final String title;
  final List<Widget> header;
  final List<Widget> footer;
  final Widget? trailing;
  final bool toolbar;
  final String? emptyTitle;
  final String? emptyMessage;
  final Widget? emptyAction;

  /// Extra refresh work of the page (e.g. reload the shop) on pull to refresh.
  final Future<void> Function()? onRefresh;

  /// Marks where the products start, for a button that scrolls to them.
  final GlobalKey? titleKey;

  /// False when the page's band already carries the title.
  final bool showTitle;

  /// Shown once between the products, after about ten of them.
  final Widget? midway;

  @override
  ConsumerState<CatalogFeedView> createState() => _CatalogFeedViewState();
}

class _CatalogFeedViewState extends ConsumerState<CatalogFeedView> {
  final _scroll = ScrollController();
  CatalogSort? _chosenSort;
  CatalogSort get _sort => _chosenSort ?? widget.base.sort;
  double? _min;
  double? _max;

  CatalogQuery get _query => CatalogQuery(
    text: widget.base.text,
    category: widget.base.category,
    collection: widget.base.collection,
    group: widget.base.group,
    shopId: widget.base.shopId,
    sort: _sort,
    minPrice: _min,
    maxPrice: _max,
  );

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_maybeMore);
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  /// Like the website (IntersectionObserver, rootMargin 1600px): ask for more about two screens before the end.
  void _maybeMore() {
    if (!_scroll.hasClients || _scroll.position.extentAfter > 1600) return;
    final s = ref.read(catalogFeedProvider(_query));
    if (s.hasMore && !s.loading && s.error == null) unawaited(ref.read(catalogFeedProvider(_query).notifier).loadMore());
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final q = _query;
    final feed = ref.watch(catalogFeedProvider(q));
    // A short first page may not fill the screen: check again once it is laid out.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _maybeMore();
    });
    final filtered = _min != null || _max != null;
    final slivers = <Widget>[
      ...widget.header,
      if (widget.showTitle)
        SliverToBoxAdapter(
          key: widget.titleKey,
          child: KSectionHead(widget.title, trailing: widget.trailing),
        ),
      if (widget.toolbar)
        SliverToBoxAdapter(
          child: _Toolbar(sort: _sort, min: _min, max: _max, onApply: _apply),
        ),
      if (feed.firstLoad)
        const ProductGridSkeleton()
      else if (feed.items.isEmpty && feed.error != null)
        SliverToBoxAdapter(
          child: KEmptyState(
            art: isOffline(feed.error) ? KArt.offline : KArt.support,
            title: t.productsLoadFailed,
            message: errorText(t, feed.error),
            action: KButton(label: t.retry, onPressed: () => ref.read(catalogFeedProvider(q).notifier).refresh()),
          ),
        )
      else if (feed.items.isEmpty)
        SliverToBoxAdapter(
          child: KEmptyState(
            key: const Key('catalog.empty'),
            art: KArt.search,
            title: filtered ? t.noProductsMatch : (widget.emptyTitle ?? t.noProductsMatch),
            message: filtered ? t.noProductsMatchBody : widget.emptyMessage,
            action: filtered ? null : widget.emptyAction,
          ),
        )
      else ...[
        ProductGrid(products: feed.items, midway: widget.midway),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsetsDirectional.symmetric(vertical: 24),
            child: Center(
              child: feed.error != null
                  ? KButton(
                      label: t.retry,
                      variant: KButtonVariant.ghost,
                      onPressed: () => ref.read(catalogFeedProvider(q).notifier).loadMore(),
                    )
                  : feed.hasMore
                  ? Semantics(label: t.loadingMore, child: const CircularProgressIndicator.adaptive())
                  : const SizedBox(height: 8),
            ),
          ),
        ),
      ],
      ...widget.footer,
      const SliverToBoxAdapter(child: SizedBox(height: AppSpacing.xxl)),
    ];
    return RefreshIndicator.adaptive(
      color: context.k.jadeText,
      onRefresh: () async {
        await Future.wait([ref.read(catalogFeedProvider(q).notifier).refresh(), if (widget.onRefresh != null) widget.onRefresh!()]);
      },
      child: CustomScrollView(
        controller: _scroll,
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          for (final s in slivers)
            SliverPadding(
              padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.page),
              sliver: s,
            ),
        ],
      ),
    );
  }

  void _apply(CatalogSort sort, double? min, double? max) {
    final prices = ref.read(displayPricesProvider).value;
    // Prices are typed in the customer's currency; the catalogue filters in the sale currency (website `toBase`).
    final rate = prices == null ? 1.0 : (prices.rates.rates[prices.currency] ?? 1.0);
    double? base(double? v) => v == null ? null : (v / rate * 100).round() / 100;
    setState(() {
      _chosenSort = sort;
      _min = base(min);
      _max = base(max);
    });
  }
}

/// `form.toolbar` (phone layout): sort on its own row, then min / max price and "Apply".
class _Toolbar extends ConsumerStatefulWidget {
  const _Toolbar({required this.sort, required this.min, required this.max, required this.onApply});
  final CatalogSort sort;
  final double? min;
  final double? max;
  final void Function(CatalogSort sort, double? min, double? max) onApply;

  @override
  ConsumerState<_Toolbar> createState() => _ToolbarState();
}

class _ToolbarState extends ConsumerState<_Toolbar> {
  final _min = TextEditingController();
  final _max = TextEditingController();

  @override
  void dispose() {
    _min.dispose();
    _max.dispose();
    super.dispose();
  }

  void _submit(CatalogSort sort) {
    FocusScope.of(context).unfocus();
    widget.onApply(sort, double.tryParse(_min.text.replaceAll(',', '.')), double.tryParse(_max.text.replaceAll(',', '.')));
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final symbol = switch (ref.watch(displayPricesProvider).value?.currency) {
      'EUR' => '€',
      'GBP' => '£',
      _ => r'$',
    };
    final labels = {CatalogSort.newest: t.sortNewest, CatalogSort.priceAsc: t.sortPriceAsc, CatalogSort.priceDesc: t.sortPriceDesc};
    InputDecoration box(String hint) => InputDecoration(hintText: hint, constraints: const BoxConstraints(minHeight: 38));
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: 4, bottom: 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 8,
        children: [
          DropdownButtonFormField<CatalogSort>(
            key: const Key('toolbar.sort'),
            initialValue: widget.sort,
            isExpanded: true,
            decoration: InputDecoration(labelText: t.sortLabel, constraints: const BoxConstraints(minHeight: 38)),
            borderRadius: AppRadius.md,
            items: [for (final s in CatalogSort.values) DropdownMenuItem(value: s, child: Text(labels[s]!))],
            onChanged: (s) => _submit(s ?? CatalogSort.newest),
          ),
          Row(
            spacing: 8,
            children: [
              Expanded(
                child: TextField(
                  key: const Key('toolbar.min'),
                  controller: _min,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  textInputAction: TextInputAction.next,
                  decoration: box(t.minPrice(symbol)),
                ),
              ),
              Expanded(
                child: TextField(
                  key: const Key('toolbar.max'),
                  controller: _max,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => _submit(widget.sort),
                  decoration: box(t.maxPrice(symbol)),
                ),
              ),
              KButton(
                key: const Key('toolbar.apply'),
                label: t.apply,
                small: true,
                variant: KButtonVariant.ghost,
                onPressed: () => _submit(widget.sort),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// `.cats`: horizontally scrolling chips ("All" + categories / aisles).
class ChipRow extends StatelessWidget {
  const ChipRow({super.key, required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    padding: const EdgeInsetsDirectional.only(top: 4, bottom: 2),
    child: Row(spacing: 8, children: children),
  );
}

/// Category chips: products deliverable to the chosen country only (`GET /api/categories`, count > 0).
class CategoryChips extends ConsumerWidget {
  const CategoryChips({super.key, this.selected});
  final String? selected;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final cats = ref.watch(categoriesProvider).value ?? const <Category>[];
    if (cats.isEmpty) return const SizedBox.shrink();
    return ChipRow(
      children: [
        KChip(
          key: const Key('cat.all'),
          label: t.chipAll,
          selected: selected == null,
          onTap: () => selected == null ? null : Navigator.of(context).popUntil((r) => r.isFirst),
        ),
        for (final c in cats)
          KChip(
            key: Key('cat.${c.id}'),
            label: c.nameFor(lang),
            selected: c.id == selected,
            onTap: () {
              if (c.id == selected) return;
              final route = CatalogRoutes.category(c.id);
              if (selected != null) {
                Navigator.of(context).pushReplacement(route);
              } else {
                Navigator.of(context).push(route);
              }
            },
          ),
      ],
    );
  }
}

// ───────────────────────────── #/search/<q> ─────────────────────────────

/// Search results (`#/search/<q>`): "Results for “q”", matching shops, then the products.
class SearchResultsScreen extends ConsumerWidget {
  const SearchResultsScreen({super.key, required this.query});
  final String query;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final shops = ref.watch(shopsProvider(query)).value ?? const <ShopSummary>[];
    return StorePage(
      query: query,
      child: CatalogFeedView(
        base: CatalogQuery(text: query),
        title: t.productsTitle,
        emptyTitle: t.noProductsMatch,
        emptyMessage: t.noProductsMatchBody,
        header: [
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsetsDirectional.only(top: 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  KBackLink(label: t.allProducts, onTap: () => Navigator.of(context).popUntil((r) => r.isFirst)),
                  const SizedBox(height: 6),
                  Text(t.resultsFor(query), style: KinanType.of(context).h2),
                ],
              ),
            ),
          ),
          if (shops.isNotEmpty) ...[
            SliverToBoxAdapter(child: KSectionHead(t.shopsTitle)),
            SliverList.separated(
              itemCount: shops.length,
              separatorBuilder: (_, _) => const SizedBox(height: 12),
              itemBuilder: (_, i) => ShopCard(shop: shops[i], compact: true),
            ),
          ],
          const SliverToBoxAdapter(
            child: Padding(padding: EdgeInsetsDirectional.only(top: 12), child: CategoryChips()),
          ),
        ],
      ),
    );
  }
}

// ───────────────────────────── #/c/<id> ─────────────────────────────

class CategoryScreen extends ConsumerWidget {
  const CategoryScreen({super.key, required this.categoryId});
  final String categoryId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final cat = (ref.watch(categoriesProvider).value ?? const <Category>[]).where((c) => c.id == categoryId).firstOrNull;
    return StorePage(
      child: CatalogFeedView(
        base: CatalogQuery(category: categoryId),
        title: cat?.nameFor(lang) ?? t.productsTitle,
        showTitle: false,
        header: [
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsetsDirectional.only(top: 8, bottom: 8),
              child: Align(
                alignment: AlignmentDirectional.centerStart,
                child: KBackLink(label: t.allProducts, onTap: () => Navigator.of(context).popUntil((r) => r.isFirst)),
              ),
            ),
          ),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsetsDirectional.only(bottom: 18),
              child: KBand(title: cat?.nameFor(lang) ?? t.productsTitle, picture: HomeArt(departmentArt(categoryId), height: 72)),
            ),
          ),
          SliverToBoxAdapter(child: CategoryChips(selected: categoryId)),
        ],
      ),
    );
  }
}

// ───────────────────────────── #/x/<id>[/<group>] ─────────────────────────────

/// A department (`departmentPage()`) or seasonal collection: green hero, aisle chips, products.
class CollectionScreen extends ConsumerWidget {
  const CollectionScreen({super.key, required this.collectionId, this.group});
  final String collectionId;
  final String? group;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final cfg = ref.watch(storeConfigProvider);
    final c = cfg.value?.collection(collectionId);
    if (c == null) {
      return StorePage(
        child: cfg.isLoading
            ? const LoadingView()
            : KEmptyState(
                art: KArt.waiting,
                title: t.collectionEnded,
                message: t.collectionEndedBody,
                action: KButton(
                  label: t.backToShop,
                  variant: KButtonVariant.ghost,
                  onPressed: () => Navigator.of(context).popUntil((r) => r.isFirst),
                ),
              ),
      );
    }
    final name = c.nameFor(lang);
    final g = c.groups.where((x) => x.id == group).firstOrNull;
    return StorePage(
      child: CatalogFeedView(
        base: CatalogQuery(collection: c.id, group: group),
        title: g?.nameFor(lang) ?? name,
        header: [
          SliverToBoxAdapter(
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: KBackLink(label: t.allProducts, onTap: () => Navigator.of(context).popUntil((r) => r.isFirst)),
            ),
          ),
          SliverToBoxAdapter(
            child: _DepartmentHero(collection: c, name: name),
          ),
          SliverToBoxAdapter(
            child: ChipRow(
              children: [
                KChip(
                  label: t.chipAll,
                  selected: group == null,
                  onTap: () => group == null ? null : Navigator.of(context).pushReplacement(CatalogRoutes.collection(c.id)),
                ),
                for (final x in c.groups)
                  KChip(
                    key: Key('aisle.${x.id}'),
                    label: x.nameFor(lang),
                    selected: x.id == group,
                    onTap: () => x.id == group ? null : Navigator.of(context).pushReplacement(CatalogRoutes.collection(c.id, group: x.id)),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// `.dept-hero`: green gradient card, the department's 3D object, title, line, pills (fast delivery, count, share).
class _DepartmentHero extends ConsumerWidget {
  const _DepartmentHero({required this.collection, required this.name});
  final StoreCollection collection;
  final String name;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final type = KinanType.of(context);
    Widget pill(String text, {VoidCallback? onTap, KinanIcon? icon}) => Material(
      color: Colors.white.withValues(alpha: .16),
      shape: StadiumBorder(side: BorderSide(color: Colors.white.withValues(alpha: .3))),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 6),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (icon != null) ...[KIcon(icon, size: 14, color: Colors.white), const SizedBox(width: 4)],
              Flexible(
                child: Text(
                  text,
                  style: type.body(size: 13, weight: FontWeight.w600, color: Colors.white, height: 1.2),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    final origin = ref.watch(catalogOriginProvider);
    return Container(
      margin: const EdgeInsetsDirectional.only(top: 8, bottom: 10),
      clipBehavior: Clip.antiAlias,
      decoration: const BoxDecoration(
        borderRadius: BorderRadius.all(Radius.circular(22)),
        gradient: LinearGradient(
          begin: AlignmentDirectional.topStart,
          end: AlignmentDirectional.bottomEnd,
          colors: [Color(0xFF0F7A5C), Color(0xFF0B5240)],
        ),
      ),
      child: Stack(
        children: [
          PositionedDirectional(end: 8, bottom: 8, child: HomeArt(departmentArt(collection.id), height: 96)),
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 22, 112, 18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 8,
              children: [
                Text(name, style: type.display(size: 28, color: Colors.white, letterSpacingEm: -.03).copyWith(height: 1.05)),
                Text(t.departmentLine, style: type.body(color: Colors.white.withValues(alpha: .92))),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    pill('🚚 ${t.departmentFast}'),
                    pill('📦 ${collection.count} ${t.productsWord}'),
                    pill(
                      t.share,
                      icon: KinanIcon.share,
                      onTap: () => SharePlus.instance.share(
                        ShareParams(uri: origin.resolve('/shop/${collection.id}'), subject: 'Kinan ${collection.name}'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ───────────────────────────── #/shops ─────────────────────────────

class ShopsScreen extends ConsumerWidget {
  const ShopsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final type = KinanType.of(context);
    final shops = ref.watch(shopsProvider(''));
    return StorePage(
      child: RefreshIndicator.adaptive(
        color: context.k.jadeText,
        onRefresh: () => ref.refresh(shopsProvider('').future),
        child: ListView(
          padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.xxl),
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: KBackLink(label: t.allProducts, onTap: () => Navigator.of(context).popUntil((r) => r.isFirst)),
            ),
            const SizedBox(height: 6),
            Text(t.shopsTitle, style: type.h1),
            const SizedBox(height: 4),
            Text(t.shopsIntro, style: type.body(size: 13, color: context.k.muted)),
            const SizedBox(height: 16),
            ...switch (shops) {
              AsyncData(:final value) when value.isEmpty => [KEmptyState(art: KArt.store, title: t.noShops, message: t.noShopsBody)],
              AsyncData(:final value) => [
                for (final s in value)
                  Padding(
                    padding: const EdgeInsetsDirectional.only(bottom: 12),
                    child: ShopCard(shop: s),
                  ),
              ],
              AsyncError(:final error) => [ErrorView(error: error, onRetry: () => ref.invalidate(shopsProvider('')))],
              _ => [const KSkeleton(height: 160, radius: AppRadius.lg)],
            },
          ],
        ),
      ),
    );
  }
}

/// `.panel.shopcard`: large logo, name, product count, two lines of description.
class ShopCard extends StatelessWidget {
  const ShopCard({super.key, required this.shop, this.compact = false});
  final ShopSummary shop;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    return KPanel(
      key: Key('shop.${shop.id}'),
      onTap: () => Navigator.of(context).push(CatalogRoutes.shop(shop.id)),
      child: Row(
        children: [
          KShopLogo(name: shop.name, logoUrl: shop.logo, size: ShopLogoSize.large),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 2,
              children: [
                Text(shop.name, style: type.body(weight: FontWeight.w700)),
                if (!compact) ...[
                  Text(t.productCount(shop.products), style: type.body(size: 13, color: k.muted)),
                  if ((shop.description ?? '').isNotEmpty)
                    Text(shop.description!, maxLines: 2, overflow: TextOverflow.ellipsis, style: type.body(size: 13)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ───────────────────────────── #/s/<id> ─────────────────────────────

/// A shop page (`shopPage()`): cover, logo + name + share, description, the shop's products, its return policy.
class ShopScreen extends ConsumerWidget {
  const ShopScreen({super.key, required this.shopId});
  final String shopId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final shop = ref.watch(shopProvider(shopId));
    return StorePage(
      child: switch (shop) {
        AsyncData(:final value) => CatalogFeedView(
          base: CatalogQuery(shopId: shopId),
          title: t.productsTitle,
          toolbar: false,
          emptyTitle: t.noProductsMatch,
          onRefresh: () => ref.refresh(shopProvider(shopId).future),
          header: [
            SliverToBoxAdapter(
              child: Align(
                alignment: AlignmentDirectional.centerStart,
                child: KBackLink(label: t.shopsTitle, onTap: () => Navigator.of(context).pushReplacement(CatalogRoutes.shops())),
              ),
            ),
            SliverToBoxAdapter(child: _ShopHero(shop: value)),
          ],
          footer: [if ((value.returnPolicy ?? '').isNotEmpty) SliverToBoxAdapter(child: _ReturnPolicy(text: value.returnPolicy!))],
        ),
        AsyncError(:final error) => ErrorView(error: error, onRetry: () => ref.invalidate(shopProvider(shopId))),
        _ => const LoadingView(),
      },
    );
  }
}

class _ShopHero extends ConsumerWidget {
  const _ShopHero({required this.shop});
  final ShopDetail shop;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final origin = ref.watch(catalogOriginProvider);
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: 8),
      child: KPanel(
        padding: EdgeInsetsDirectional.zero,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (shop.cover != null) AspectRatio(aspectRatio: 3, child: NetImage(shop.cover, decodeWidth: 420)),
            Padding(
              padding: const EdgeInsetsDirectional.all(16),
              child: Row(
                children: [
                  KShopLogo(name: shop.name, logoUrl: shop.logo, size: ShopLogoSize.large),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: 4,
                      children: [
                        Text(shop.name, style: type.h1.copyWith(fontSize: 24)),
                        if ((shop.rating ?? 0) > 0) KStars(rating: shop.rating!, count: shop.reviews),
                      ],
                    ),
                  ),
                  KButton(
                    key: const Key('shop.share'),
                    label: t.share,
                    icon: KinanIcon.share,
                    small: true,
                    variant: KButtonVariant.quiet,
                    onPressed: () => SharePlus.instance.share(ShareParams(uri: origin.resolve('/s/${shop.id}'), subject: shop.name)),
                  ),
                ],
              ),
            ),
            if ((shop.description ?? '').isNotEmpty)
              Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 16),
                child: Text(shop.description!, style: type.body(color: k.ink2)),
              ),
          ],
        ),
      ),
    );
  }
}

/// `details.panel`: the shop's return policy, folded.
class _ReturnPolicy extends StatelessWidget {
  const _ReturnPolicy({required this.text});
  final String text;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: 8),
      child: KFold(title: t.returnPolicy, text: text, size: 13),
    );
  }
}

// ───────────────────────────── #/deals ─────────────────────────────

/// Today's deals (`dealsPage()`): the products of the day's deal list, with the time left.
class DealsScreen extends ConsumerWidget {
  const DealsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final type = KinanType.of(context);
    final cfg = ref.watch(storeConfigProvider).value;
    final items = ref.watch(dealsProductsProvider);
    final campaign = cfg?.campaign?.live == true ? cfg!.campaign : null;
    final title = campaign != null ? '🖤 ${campaign.nameFor(lang)}' : '🔥 ${t.todaysDeals}';
    final ends = cfg?.deals?.ends;
    return StorePage(
      child: RefreshIndicator.adaptive(
        color: context.k.jadeText,
        onRefresh: () async {
          ref.invalidate(storeConfigProvider);
          await ref.refresh(dealsProductsProvider.future).catchError((Object _) => const <ProductCard>[]);
        },
        child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            SliverPadding(
              padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.page),
              sliver: SliverToBoxAdapter(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    KBackLink(label: t.backToShop, onTap: () => Navigator.of(context).popUntil((r) => r.isFirst)),
                    const SizedBox(height: 6),
                    Text(title, style: type.h2),
                    if (ends != null) ...[
                      const SizedBox(height: 4),
                      Wrap(
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 6,
                        children: [
                          Text('${t.dealsDaily} · ${t.endsIn}', style: type.body(size: 13, color: context.k.muted)),
                          Countdown(until: ends),
                        ],
                      ),
                    ],
                    const SizedBox(height: 16),
                  ],
                ),
              ),
            ),
            SliverPadding(
              padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.page),
              sliver: switch (items) {
                AsyncData(:final value) when value.isEmpty => SliverToBoxAdapter(
                  child: KEmptyState(art: KArt.waiting, title: t.noDeals),
                ),
                AsyncData(:final value) => ProductGrid(products: value),
                AsyncError() => SliverToBoxAdapter(
                  child: KEmptyState(
                    art: KArt.support,
                    title: t.dealsFailed,
                    action: KButton(label: t.retry, onPressed: () => ref.invalidate(dealsProductsProvider)),
                  ),
                ),
                _ => const ProductGridSkeleton(),
              },
            ),
            const SliverToBoxAdapter(child: SizedBox(height: AppSpacing.xxl)),
          ],
        ),
      ),
    );
  }
}

/// `.countdown`: red pill with the time left (hh:mm:ss), ticking every second.
class Countdown extends StatefulWidget {
  const Countdown({super.key, required this.until, this.dark = false});
  final DateTime until;

  /// On a dark band (campaign): plain white text instead of the red pill.
  final bool dark;

  @override
  State<Countdown> createState() => _CountdownState();
}

class _CountdownState extends State<Countdown> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => setState(() {}));
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    var left = widget.until.difference(DateTime.now());
    if (left.isNegative) left = Duration.zero;
    String two(int n) => n.toString().padLeft(2, '0');
    final days = left.inDays;
    final text = '${days > 0 ? '${days}d ' : ''}${two(left.inHours % 24)}:${two(left.inMinutes % 60)}:${two(left.inSeconds % 60)}';
    final style = TextStyle(
      fontFamily: KinanFonts.body,
      fontWeight: FontWeight.w700,
      fontSize: 14,
      height: 1.2,
      color: Colors.white,
      fontFeatures: const [FontFeature.tabularFigures()],
    );
    final label = Text(text, style: style, textDirection: TextDirection.ltr);
    if (widget.dark) return label;
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 4),
      decoration: const BoxDecoration(color: AppColors.deal, borderRadius: BorderRadius.all(Radius.circular(10))),
      child: label,
    );
  }
}
