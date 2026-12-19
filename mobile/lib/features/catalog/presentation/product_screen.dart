// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:kinan_core/core/ui/ddp_trust_cluster.dart';
import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';

import '../../../core/money/money.dart';
import '../../../core/session/session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_icons.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/shell_tab.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../cart_checkout/cart_module.dart';
import '../../cart_checkout/domain/cart_line.dart';
import '../catalog_module.dart';
import '../domain/product.dart';
import 'catalog_screens.dart' show Countdown;
import 'store_top_bar.dart' show CountryChip;
import 'product_tile.dart';

/// Shipping to the chosen country for (product, variant, quantity): the price the website shows on its product page.
final productQuoteProvider = FutureProvider.autoDispose.family<ShippingQuote?, (String, String, int)>((ref, key) async {
  final country = ref.watch(deviceCountryProvider);
  if (country == null) return null;
  try {
    return await ref.watch(catalogRepositoryProvider).quote(listingId: key.$1, variantId: key.$2, qty: key.$3, country: country);
  } catch (_) {
    return null; // shown as "+ shipping", like the website
  }
});

/// Common option-group names in Arabic, as the website shows them (`OPT_AR` / `optName()` in public/shop.html).
const _optionNamesAr = {
  'color': 'اللون',
  'colour': 'اللون',
  'size': 'المقاس',
  'style': 'النمط',
  'type': 'النوع',
  'model': 'الموديل',
  'material': 'الخامة',
  'capacity': 'السعة',
  'length': 'الطول',
  'option': 'الخيار',
  'pattern': 'النقشة',
  'specification': 'المواصفات',
  'specs': 'المواصفات',
  'quantity': 'الكمية',
  'shoe size': 'مقاس الحذاء',
  'plug type': 'نوع القابس',
};

/// The seller's option-group name, translated like the website when the app is in Arabic.
String optionName(String name, String lang) {
  final k = name.trim();
  return lang == 'ar' ? _optionNamesAr[k.toLowerCase()] ?? k : k;
}

/// Whether the signed-in customer saved this product (false for guests).
final productSavedProvider = FutureProvider.autoDispose.family<bool, String>((ref, id) async {
  if (!ref.watch(sessionProvider).isSignedIn) return false;
  return ref.watch(catalogRepositoryProvider).isSaved(id).catchError((Object _) => false);
});

/// The website's product page (`product()` in public/shop.html). Works signed out; seller text is plain text only.
class ProductScreen extends ConsumerWidget {
  const ProductScreen({super.key, required this.listingId});
  final String listingId;

  static Route<void> route(String listingId) => CatalogRoutes.product(listingId);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final product = ref.watch(productDetailProvider(listingId));
    return StorePage(
      child: switch (product) {
        AsyncData(:final value) => _ProductBody(key: ValueKey(value.id), product: value),
        AsyncError(:final error) => ErrorView(error: error, onRetry: () => ref.invalidate(productDetailProvider(listingId))),
        _ => const _ProductSkeleton(),
      },
    );
  }
}

class _ProductSkeleton extends StatelessWidget {
  const _ProductSkeleton();

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsetsDirectional.all(AppSpacing.page),
    children: const [
      KSkeleton(aspectRatio: 1, radius: AppRadius.lg),
      SizedBox(height: 18),
      KSkeleton(height: 32),
      SizedBox(height: 12),
      KSkeleton(height: 120),
    ],
  );
}

class _ProductBody extends ConsumerStatefulWidget {
  const _ProductBody({super.key, required this.product});
  final ProductDetail product;

  @override
  ConsumerState<_ProductBody> createState() => _ProductBodyState();
}

class _ProductBodyState extends ConsumerState<_ProductBody> {
  late ProductVariant? _variant = p.variants.where((v) => v.inStock).firstOrNull ?? p.variants.firstOrNull;
  late final List<String?> _picks = List<String?>.generate(p.optionGroups.length, (i) => _variant?.pick.elementAtOrNull(i));
  int _qty = 1;
  int _image = 0;
  final _pages = PageController();

  ProductDetail get p => widget.product;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  /// Option groups: the variant whose `pick` matches every chosen value.
  void _choose(int group, String value) {
    _picks[group] = value;
    final match = p.variants.where((v) {
      for (var i = 0; i < _picks.length; i++) {
        if (_picks[i] != null && v.pick.elementAtOrNull(i) != _picks[i]) return false;
      }
      return true;
    });
    setState(() => _variant = match.where((v) => v.inStock).firstOrNull ?? match.firstOrNull ?? _variant);
  }

  Future<void> _add({required bool buyNow}) async {
    final v = _variant;
    if (v == null) return;
    final t = AppLocalizations.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final title = lang == 'ar' && (p.titleAr ?? '').isNotEmpty ? p.titleAr! : p.title;
    final safeTitle = title.length > CartLine.maxTitle ? title.substring(0, CartLine.maxTitle) : title;
    unawaited(HapticFeedback.mediumImpact());
    await ref.read(cartControllerProvider.notifier).add(CartLine(listingId: p.id, mpSkuId: v.id, qty: _qty, title: safeTitle));
    if (!mounted) return;
    if (buyNow) {
      ref.read(shellTabProvider.notifier).show(ShellTab.cart);
    } else {
      showKToast(context, t.addedToCart);
    }
  }

  Future<void> _toggleSave(bool saved) async {
    final t = AppLocalizations.of(context);
    if (!ref.read(sessionProvider).isSignedIn) {
      ref.read(shellTabProvider.notifier).show(ShellTab.account); // sign in, then come back
      return;
    }
    try {
      await ref.read(catalogRepositoryProvider).setSaved(p.id, saved: !saved);
      ref.invalidate(productSavedProvider(p.id));
      if (mounted) showKToast(context, saved ? t.savedRemoved : t.savedAdded);
    } catch (e) {
      if (mounted) showKToast(context, errorText(t, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final title = lang == 'ar' && (p.titleAr ?? '').isNotEmpty ? p.titleAr! : p.title;
    final description = lang == 'ar' && (p.descriptionAr ?? '').isNotEmpty ? p.descriptionAr : p.description;
    final prices = ref.watch(displayPricesProvider).value;
    Money show(Money m) => prices == null ? m : prices.show(m);
    final country = ref.watch(deviceCountryProvider);
    final v = _variant;
    final images = p.images.isEmpty && v?.imageUrl != null ? [v!.imageUrl!] : p.images;
    final canBuy = v != null && v.inStock && p.availableInCountry;
    final quote = v == null ? null : ref.watch(productQuoteProvider((p.id, v.id, _qty)));
    final saved = ref.watch(productSavedProvider(p.id)).value ?? false;
    final origin = ref.watch(catalogOriginProvider);

    // Price: product only before a country is chosen; then items + shipping for this quantity (website `landed()`).
    Widget price() {
      if (v == null) return const SizedBox.shrink();
      final unit = v.price;
      final items = Money(unit.minor * _qty, unit.currency);
      String note;
      Money shown;
      var loading = false;
      if (country == null) {
        shown = items;
        note = t.priceProductOnly;
      } else if (quote == null || quote.isLoading) {
        shown = items;
        note = '';
        loading = true;
      } else if (quote.value == null) {
        shown = items;
        note = t.pricePlusShipping;
      } else {
        final q = quote.value!;
        shown = q.total(unit, _qty);
        note = (q.fee.minor > 0 ? t.priceIncludingShipping : t.priceShippingIncluded) + (_qty > 1 ? ' · ${t.pieces(_qty)}' : '');
      }
      return Wrap(
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 8,
        runSpacing: 4,
        children: [
          AnimatedOpacity(
            opacity: loading ? .55 : 1,
            duration: const Duration(milliseconds: 150),
            child: PriceTag(loading ? '…' : formatMoney(show(shown)), large: true, key: const Key('product.price')),
          ),
          if (note.isNotEmpty) Text(note, style: type.body(size: 13, color: k.muted)),
        ],
      );
    }

    final stock = v == null
        ? ''
        : !p.availableInCountry
        ? t.productNotAvailable
        : !v.inStock
        ? t.productOutOfStock
        : (v.stock != null && v.stock! < 20)
        ? t.onlyLeft(v.stock!)
        : t.inStock;

    // Sticky buy bar (redesign): the two buying actions stay on screen while the page scrolls.
    final buyBar = Container(
      key: const Key('product.buyBar'),
      padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 10, AppSpacing.page, 10),
      decoration: BoxDecoration(
        color: k.surface,
        border: Border(top: BorderSide(color: k.line)),
      ),
      child: Row(
        children: [
          Expanded(
            flex: 3,
            child: KButton(
              key: const Key('product.add'),
              label: t.addToCart,
              block: true,
              onPressed: canBuy ? () => _add(buyNow: false) : null,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            flex: 2,
            child: KButton(
              key: const Key('product.buy'),
              label: t.buyNow,
              block: true,
              variant: KButtonVariant.ghost,
              onPressed: canBuy ? () => _add(buyNow: true) : null,
            ),
          ),
        ],
      ),
    );

    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.xxl),
            children: [
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: KBackLink(label: t.backToShop, onTap: () => Navigator.of(context).maybePop()),
              ),
              const SizedBox(height: 8),
              // .gallery: swipeable main photo (contain on white) + thumbnails.
              ClipRRect(
                borderRadius: AppRadius.lg,
                child: AspectRatio(
                  aspectRatio: 1,
                  child: images.isEmpty
                      ? const NetImage(null)
                      : PageView.builder(
                          controller: _pages,
                          itemCount: images.length,
                          onPageChanged: (i) => setState(() => _image = i),
                          itemBuilder: (_, i) =>
                              NetImage(images[i], fit: BoxFit.contain, label: title, background: Colors.white, decodeWidth: 420),
                        ),
                ),
              ),
              if (images.length > 1) ...[
                const SizedBox(height: 10),
                SizedBox(
                  height: 64,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: images.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 8),
                    itemBuilder: (_, i) => Semantics(
                      button: true,
                      selected: i == _image,
                      label: t.photoN(i + 1),
                      child: GestureDetector(
                        onTap: () => _pages.animateToPage(i, duration: const Duration(milliseconds: 250), curve: Curves.easeOut),
                        child: Container(
                          width: 64,
                          height: 64,
                          clipBehavior: Clip.antiAlias,
                          decoration: BoxDecoration(
                            borderRadius: AppRadius.md,
                            border: Border.all(color: i == _image ? k.jade : Colors.transparent, width: 2),
                            color: k.chip,
                          ),
                          child: NetImage(images[i], decodeWidth: 64),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 20),
              if (p.shop != null)
                InkWell(
                  key: const Key('product.shop'),
                  onTap: p.shop!.id.isEmpty ? null : () => Navigator.of(context).push(CatalogRoutes.shop(p.shop!.id)),
                  child: Row(
                    children: [
                      KShopLogo(name: p.shop!.name, logoUrl: p.shop!.logo, size: ShopLogoSize.small),
                      const SizedBox(width: 8),
                      Flexible(
                        child: Text.rich(
                          TextSpan(
                            text: '${t.soldBy} ',
                            children: [
                              TextSpan(
                                text: p.shop!.name,
                                style: const TextStyle(fontWeight: FontWeight.w700),
                              ),
                            ],
                          ),
                          style: type.body(size: 13, color: k.muted),
                        ),
                      ),
                    ],
                  ),
                ),
              const SizedBox(height: 12),
              Text(title, key: const Key('product.title'), style: type.display(size: 22)),
              const SizedBox(height: 12),
              price(),
              const SizedBox(height: 16),
              // Every label states only what this listing's data supports.
              DdpTrustCluster(
                key: const Key('product.trust'),
                deliveryLabel: quote?.value?.taxesIncluded == true ? t.ddpIncluded : t.trustTracked,
                returnsLabel: p.returnPolicy == null ? t.trustReturns7 : t.trustSellerReturns,
                paymentLabel: t.trustSecurePay,
                safetyLabel: p.fulfillment == 'direct' ? t.trustSellerShips : t.trustChecked,
              ),
              if (p.dealPct != null) ...[
                const SizedBox(height: 12),
                Wrap(
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    DealBadge(p.dealPct!),
                    Text(t.todaysDealEndsIn, style: type.body(size: 14)),
                    if (p.dealEnds != null) Countdown(until: p.dealEnds!),
                  ],
                ),
              ],
              // Option groups ("Colour: Sand") or a flat list of variants.
              if (p.optionGroups.isNotEmpty)
                for (var g = 0; g < p.optionGroups.length; g++) ...[
                  const SizedBox(height: 20),
                  Text.rich(
                    TextSpan(
                      text: '${optionName(p.optionGroups[g].name, lang)}: ',
                      style: const TextStyle(fontWeight: FontWeight.w600),
                      children: [
                        TextSpan(
                          text: _picks[g] ?? '',
                          style: TextStyle(fontWeight: FontWeight.w400, color: k.muted),
                        ),
                      ],
                    ),
                    style: type.body(),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final value in p.optionGroups[g].values)
                        _VariantButton(
                          key: Key('option.$g.$value'),
                          label: value,
                          selected: _picks[g] == value,
                          available: p.variants.any((x) => x.pick.elementAtOrNull(g) == value && x.inStock),
                          onTap: () => _choose(g, value),
                        ),
                    ],
                  ),
                ]
              else if (p.variants.length > 1) ...[
                const SizedBox(height: 20),
                Text(t.optionLabel, style: type.h3),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final o in p.variants)
                      _VariantButton(
                        label: o.label.isEmpty ? o.id : o.label,
                        selected: o.id == v?.id,
                        available: o.inStock,
                        onTap: o.inStock ? () => setState(() => _variant = o) : null,
                      ),
                  ],
                ),
              ],
              const SizedBox(height: 20),
              Row(
                children: [
                  QuantityStepper(value: _qty, onChanged: (q) => setState(() => _qty = q)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      stock,
                      key: const Key('product.stock'),
                      style: type.body(size: 13, color: k.muted),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              Wrap(
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 6,
                runSpacing: 6,
                children: [
                  KButton(
                    key: const Key('product.share'),
                    label: t.share,
                    icon: KinanIcon.share,
                    variant: KButtonVariant.quiet,
                    onPressed: () => SharePlus.instance.share(ShareParams(uri: origin.resolve('/p/${p.id}'), subject: title)),
                  ),
                  KButton(
                    key: const Key('product.save'),
                    label: saved ? t.savedLabel : t.saveLabel,
                    leading: KIcon(saved ? KinanIcon.heartFilled : KinanIcon.heart, size: 18, color: saved ? AppColors.heart : k.ink),
                    variant: KButtonVariant.quiet,
                    onPressed: () => _toggleSave(saved),
                  ),
                  if ((p.rating ?? 0) > 0) KStars(rating: p.rating!, count: p.reviews),
                ],
              ),
              const SizedBox(height: 20),
              if (country == null)
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: KButton(
                    key: const Key('product.country'),
                    label: t.deliveryCountry,
                    variant: KButtonVariant.ghost,
                    onPressed: () => showCountrySelector(context),
                  ),
                )
              else ...[
                if (quote?.value case final q?) ...[
                  _Landed(quote: q, unit: v!.price, qty: _qty, direct: p.fulfillment == 'direct', show: show),
                  const SizedBox(height: 12),
                ],
                _Arrival(listingId: p.id, country: country),
                const SizedBox(height: 20),
                _ShippingPanel(direct: p.fulfillment == 'direct'),
              ],
              const SizedBox(height: 20),
              KFold(title: t.returnsTitle, text: p.returnPolicy ?? t.defaultReturnPolicy),
              if ((description ?? '').isNotEmpty) ...[const SizedBox(height: 20), KFold(title: t.aboutProduct, text: description!)],
              _Reviews(listingId: p.id),
              _Similar(listingId: p.id, together: true), _Similar(listingId: p.id),
            ],
          ),
        ),
        buyBar,
      ],
    );
  }
}

/// `.variants button`: radius 10, line border; selected jade border on jade-soft; unavailable faded and struck.
class _VariantButton extends StatelessWidget {
  const _VariantButton({super.key, required this.label, required this.selected, required this.available, required this.onTap});
  final String label;
  final bool selected;
  final bool available;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return Semantics(
      selected: selected,
      button: true,
      child: Opacity(
        opacity: available ? 1 : .45,
        child: Material(
          color: selected ? k.jadeSoft : k.surface,
          shape: RoundedRectangleBorder(
            borderRadius: AppRadius.md,
            side: BorderSide(color: selected ? k.jade : k.line),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsetsDirectional.symmetric(horizontal: 14, vertical: 8),
              child: Text(
                label,
                style: KinanType.of(context)
                    .body(size: 14, weight: selected ? FontWeight.w600 : FontWeight.w500, height: 1.3)
                    .copyWith(decoration: available ? null : TextDecoration.lineThrough),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// `#eta`: "🚚 Arrives Mon 21 – Wed 30 Dec · United Kingdom".
class _Arrival extends ConsumerWidget {
  const _Arrival({required this.listingId, required this.country});
  final String listingId;
  final String country;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final d = ref.watch(deliveryEstimateProvider(listingId)).value;
    if (d == null || d.from == null || d.to == null) return const SizedBox.shrink();
    final loc = lang == 'ar' ? 'ar' : 'en_GB';
    final sameMonth = d.from!.month == d.to!.month;
    String f(DateTime x, bool month) => DateFormat(month ? 'EEE d MMM' : 'EEE d', loc).format(x.toLocal());
    final name =
        (ref.watch(storeConfigProvider).value?.countries ?? const <Country>[]).where((c) => c.code == country).firstOrNull?.nameFor(lang) ??
        country;
    final arrival = Text.rich(
      TextSpan(
        children: [
          TextSpan(
            text: '🚚 ${t.arrives} ${f(d.from!, !sameMonth)} – ${f(d.to!, true)}',
            style: const TextStyle(fontWeight: FontWeight.w700),
          ),
          TextSpan(
            text: ' · $name',
            style: TextStyle(color: k.muted),
          ),
        ],
      ),
      key: const Key('product.eta'),
      style: type.body(size: 13, height: 1.5),
    );
    final x = d.christmas;
    if (x == null) return arrival;
    final orderBy = x.orderBy;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        arrival,
        Text(
          x.before
              ? '🎄 ${t.arrivesBeforeChristmas}${orderBy != null && orderBy.isAfter(DateTime.now()) ? ' — ${t.orderBy} ${f(orderBy, true)}' : ''}'
              : t.mayArriveAfterChristmas,
          style: type.body(size: 13, color: x.before ? k.jade : k.muted, weight: x.before ? FontWeight.w600 : FontWeight.w400),
        ),
      ],
    );
  }
}

/// `.landed`: where it goes, the item + shipping split, the transit time and what customs may still charge.
class _Landed extends StatelessWidget {
  const _Landed({required this.quote, required this.unit, required this.qty, required this.direct, required this.show});
  final ShippingQuote quote;
  final Money unit;
  final int qty;
  final bool direct;
  final Money Function(Money) show;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final q = quote;
    String m(Money x) => formatMoney(show(x));
    // Transit estimate the website shows: hub items add preparation days (3) and cap the top at 15.
    final days = direct
        ? '10–15'
        : switch (RegExp(r'(\d+)\D+(\d+)').firstMatch(q.days ?? '7–15')) {
            final r? => '${int.parse(r[1]!) + 3}–${(int.parse(r[2]!) + 7).clamp(0, 15)}',
            null => '10–15',
          };
    final parts = [
      if (q.duty != null) '${t.importDuty} ${m(q.duty!)}',
      if (q.handling != null) '${t.customsHandlingFee} ${m(q.handling!)}',
      if (q.tax != null) '${t.vatTax} ${m(q.tax!)}',
    ];
    final customs = q.itemsSubtotal != null && q.fee.minor == 0
        ? t.chargesIncludedNote
        : q.taxesIncluded
        ? (parts.isEmpty ? t.taxesIncludedNote : '${t.priceIncludes} ${parts.join(' + ')} — ${t.nothingMoreOnDelivery}')
        : q.importFee != null
        ? t.euImportDutyNote(m(q.importFee!))
        : t.dutiesMayApply;
    return Container(
      key: const Key('product.landed'),
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(color: k.jadeSoft, borderRadius: AppRadius.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 6,
        children: [
          Wrap(
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              const CountryChip(),
              Text(' · ${NumberFormat.simpleCurrency(locale: "en", name: show(unit).currency).currencySymbol} ${show(unit).currency}'),
            ],
          ),
          Text.rich(
            TextSpan(
              children: [
                TextSpan(text: q.fee.minor > 0 ? t.landedItemShipping(m(q.items(unit, qty)), m(q.fee)) : t.shippingIncludedTitle),
                TextSpan(text: ' · ${t.arrivesInAbout} '),
                TextSpan(
                  text: t.daysRange(days),
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ],
            ),
            style: type.body(size: 13),
          ),
          Text(customs, style: type.body(size: 13, color: k.muted)),
        ],
      ),
    );
  }
}

/// `.panel.flat`: how the order is shipped (hub-checked vs. its own parcel), with the two time boxes.
class _ShippingPanel extends StatelessWidget {
  const _ShippingPanel({required this.direct});
  final bool direct;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    Widget box(String label, String value) => Expanded(
      child: Container(
        padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(color: k.chip, borderRadius: AppRadius.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: type.body(size: 13, color: k.muted)),
            Text(value, style: type.body(size: 13, weight: FontWeight.w700)),
          ],
        ),
      ),
    );
    return KPanel(
      padding: const EdgeInsetsDirectional.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 8,
        children: [
          Text.rich(
            TextSpan(
              children: [
                TextSpan(
                  text: '${t.shippingLabel} ',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                TextSpan(text: t.shippingPriced),
              ],
            ),
            style: type.body(size: 13),
          ),
          Row(
            children: direct
                ? [box(t.deliveryLabel, t.daysRange('10–15')), const SizedBox(width: 8), box(t.trackingLabel, t.trackingIncluded)]
                : [box(t.preparingOrder, t.daysRange('3–7')), const SizedBox(width: 8), box(t.deliveryLabel, t.daysRange('7–15'))],
          ),
          Text(direct ? t.shippingDirectNote : t.shippingHubNote, style: type.body(size: 13, color: k.muted)),
        ],
      ),
    );
  }
}

/// `#reviews`: average, then each review (name, stars, text, "✓ Verified purchase · date").
class _Reviews extends ConsumerWidget {
  const _Reviews({required this.listingId});
  final String listingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final r = ref.watch(productReviewsProvider(listingId)).value;
    if (r == null || r.count == 0) return const SizedBox.shrink();
    final lang = Localizations.localeOf(context).languageCode;
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(t.reviewsTitle, style: type.h3),
              const SizedBox(width: 8),
              if (r.average != null) KStars(rating: r.average!, count: r.count),
            ],
          ),
          for (final x in r.reviews)
            Container(
              padding: const EdgeInsetsDirectional.symmetric(vertical: 12),
              decoration: BoxDecoration(
                border: Border(bottom: BorderSide(color: k.line)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 6,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(x.name, style: type.body(weight: FontWeight.w700)),
                      ),
                      Text.rich(
                        TextSpan(
                          text: '★' * x.rating,
                          style: const TextStyle(color: AppColors.star),
                          children: [
                            TextSpan(
                              text: '★' * (5 - x.rating),
                              style: TextStyle(color: k.muted),
                            ),
                          ],
                        ),
                        semanticsLabel: '${x.rating} / 5',
                      ),
                    ],
                  ),
                  if ((x.text ?? '').isNotEmpty) Text(x.text!, style: type.body(size: 14)),
                  if (x.photos.isNotEmpty)
                    Wrap(
                      spacing: 6,
                      children: [
                        for (final u in x.photos)
                          ClipRRect(
                            borderRadius: const BorderRadius.all(Radius.circular(8)),
                            child: SizedBox.square(dimension: 64, child: NetImage(u, decodeWidth: 64)),
                          ),
                      ],
                    ),
                  Text.rich(
                    TextSpan(
                      children: [
                        TextSpan(
                          text: '✓ ${t.verifiedPurchase}',
                          style: const TextStyle(color: Color(0xFF0F7A5C)),
                        ),
                        if (x.at != null)
                          TextSpan(
                            text: ' · ${DateFormat.yMMMd(lang == 'ar' ? 'ar' : 'en_GB').format(x.at!.toLocal())}',
                            style: TextStyle(color: k.muted),
                          ),
                      ],
                    ),
                    style: type.body(size: 13),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _Similar extends ConsumerWidget {
  const _Similar({required this.listingId, this.together = false});
  final bool together;
  final String listingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final items = ref.watch(together ? togetherProvider(listingId) : similarProductsProvider(listingId)).value ?? const <ProductCard>[];
    if (items.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        KSectionHead(together ? t.pairLabel : t.similarProducts),
        ProductStrip(products: items),
      ],
    );
  }
}
