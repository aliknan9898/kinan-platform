// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show NumberFormat;
import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart' show yuanText, sellerMoney;
import '../../../l10n/seller_localizations.dart';
import '../../auth/seller_auth_module.dart';
import '../domain/product_prices.dart';
import '../products_module.dart';
import 'manual_product_screen.dart';
import 'products_screen.dart' show productStatus;

/// Website price editing: the Prices table of `editorScreen()` (imported products) and "Change price" (Kinan
/// catalogue). Only prices change here, which go live right away; title, description and photos send the product
/// back to Kinan's review and stay on the website.
class ProductPricesScreen extends ConsumerWidget {
  const ProductPricesScreen({super.key, required this.productId});
  final String productId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = SellerLocalizations.of(context);
    final data = ref.watch(productPricesProvider(productId));
    return Scaffold(
      appBar: AppBar(title: Text(t.editPrices)),
      body: switch (data) {
        AsyncData(:final value) => _PricesForm(key: ValueKey(value), product: value),
        AsyncError(:final error) => ErrorView(error: error, onRetry: () => ref.invalidate(productPricesProvider(productId))),
        _ => const LoadingView(),
      },
    );
  }
}

class _PricesForm extends ConsumerStatefulWidget {
  const _PricesForm({super.key, required this.product});
  final ProductPrices product;

  @override
  ConsumerState<_PricesForm> createState() => _PricesFormState();
}

class _PricesFormState extends ConsumerState<_PricesForm> {
  late final List<TextEditingController> _prices = [
    for (final o in widget.product.options) TextEditingController(text: o.price.amountText),
  ];
  final _markup = TextEditingController();
  bool _saving = false;
  bool _refreshing = false;
  String? _error;

  ProductPrices get _p => widget.product;

  @override
  void initState() {
    super.initState();
    // Website: the markup box starts at the shop's default markup.
    _markup.text = '${ref.read(sellerShopProvider).value?.defaultMarkupPct ?? 30}';
  }

  @override
  void dispose() {
    for (final c in _prices) {
      c.dispose();
    }
    _markup.dispose();
    super.dispose();
  }

  void _applyMarkup() {
    final mk = num.tryParse(_markup.text.trim()) ?? 0;
    setState(() {
      for (var i = 0; i < _p.options.length; i++) {
        final price = _p.withMarkup(_p.options[i], mk);
        if (price != null) _prices[i].text = price.amountText;
      }
    });
  }

  Future<void> _save() async {
    final t = SellerLocalizations.of(context);
    final prices = <String, Money>{};
    for (var i = 0; i < _p.options.length; i++) {
      final o = _p.options[i];
      final price = parsePrice(_prices[i].text, _p.currency);
      if (price == null) return setState(() => _error = t.everyOptionNeedsPrice);
      // Same rule as the server (`price > kinanPrice`), checked first so the seller sees which option.
      if (o.kinanPrice != null && price.minor <= o.kinanPrice!.minor) {
        return setState(() => _error = t.priceAboveKinan(sellerMoney(o.kinanPrice!)));
      }
      prices[o.skuId] = price;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref.read(sellerProductsRepositoryProvider).setPrices(_p.id, prices);
      if (!mounted) return;
      ref.invalidate(sellerProductsProvider);
      showKToast(context, t.pricesUpdated);
      Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) setState(() => _error = errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _refresh() async {
    final t = SellerLocalizations.of(context);
    setState(() => _refreshing = true);
    try {
      await ref.read(sellerProductsRepositoryProvider).refresh(_p.id);
      if (!mounted) return;
      ref.invalidate(sellerProductsProvider);
      if (mounted) showKToast(context, t.costStockUpdated);
      // Rebuilds this form with the new cost, stock and prices.
      ref.invalidate(productPricesProvider(_p.id));
    } catch (e) {
      if (mounted) showKToast(context, errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => _refreshing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final (label, tone) = productStatus(t, _p.status);
    final hasCost = _p.options.any((o) => o.costCny != null);
    final commission = ref.watch(sellerShopProvider).value?.profitCommissionPct ?? 20;
    return KPage(
      children: [
        const SizedBox(height: AppSpacing.md),
        Text(_p.title, style: type.body(size: 16, weight: FontWeight.w700)),
        const SizedBox(height: 6),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: [
            KPill(label, tone: tone),
            if (_p.fromKinanCatalogue) KPill(t.kinanCatalogue),
          ],
        ),
        const SizedBox(height: AppSpacing.md),
        KPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(t.prices, style: type.body(size: 16, weight: FontWeight.w700)),
              if (hasCost) ...[
                const SizedBox(height: AppSpacing.sm),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(t.markup, style: type.body(size: 13, color: k.muted)),
                    SizedBox(
                      width: 72,
                      child: TextField(
                        key: const Key('prices.markup'),
                        controller: _markup,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(suffixText: '%', isDense: true),
                      ),
                    ),
                    KButton(
                      key: const Key('prices.applyMarkup'),
                      label: t.applyToAll,
                      small: true,
                      variant: KButtonVariant.quiet,
                      onPressed: _applyMarkup,
                    ),
                  ],
                ),
              ],
              for (var i = 0; i < _p.options.length; i++) _option(context, i, commission),
              const SizedBox(height: AppSpacing.sm),
              if (hasCost) Text(t.marginNote(_num(commission), _num(_p.cnyRate), _p.currency), style: type.body(size: 12, color: k.muted)),
            ],
          ),
        ),
        if (_error != null) ...[const SizedBox(height: AppSpacing.md), KErrorText(_error!)],
        const SizedBox(height: AppSpacing.md),
        KButton(key: const Key('prices.save'), label: t.saveChanges, block: true, busy: _saving, onPressed: _saving ? null : _save),
        const SizedBox(height: AppSpacing.sm),
        Text(t.pricesGoLive, style: type.body(size: 13, color: k.muted)),
        if (_p.canRefresh) ...[
          const SizedBox(height: AppSpacing.md),
          KButton(
            key: const Key('prices.refresh'),
            label: t.refreshCostStock,
            variant: KButtonVariant.ghost,
            block: true,
            busy: _refreshing,
            onPressed: _refreshing ? null : _refresh,
          ),
        ],
        if (!_p.fromKinanCatalogue) ...[
          const SizedBox(height: AppSpacing.sm),
          KButton(
            key: const Key('prices.web'),
            label: _p.editsInApp ? t.editDetails : t.editDetailsOnWeb,
            variant: KButtonVariant.quiet,
            block: true,
            onPressed: () => _p.editsInApp
                ? Navigator.of(context).pushReplacement(MaterialPageRoute<bool>(builder: (_) => ManualProductScreen(productId: _p.id)))
                : ref.read(openSitePageProvider)(_p.websiteEditPath),
          ),
        ],
      ],
    );
  }

  Widget _option(BuildContext context, int i, num commissionPct) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final o = _p.options[i];
    final cost = _p.cost(o);
    final price = parsePrice(_prices[i].text, _p.currency);
    final margin = price == null ? null : _p.marginPct(o, price);
    final marginColor = switch (margin == null ? null : marginLevel(margin)) {
      MarginLevel.low => k.bad,
      MarginLevel.fair => k.warn,
      MarginLevel.good => k.ok,
      null => k.muted,
    };
    final stock = o.stock == null ? null : (o.stock! >= 200 ? '200+' : '${o.stock}');
    final net = price == null ? null : _p.netFor(o, price, commissionPct);
    return Padding(
      key: Key('prices.option.$i'),
      padding: const EdgeInsetsDirectional.only(top: AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(o.label ?? t.standardOption, style: type.body(size: 14, weight: FontWeight.w600)),
          const SizedBox(height: 4),
          Wrap(
            spacing: AppSpacing.md,
            runSpacing: 2,
            children: [
              if (o.costCny != null)
                Text(
                  '${t.supplierCost}: ¥${yuanText(o.costCny!)}${cost == null ? '' : ' (${sellerMoney(cost)})'}',
                  style: type.body(size: 12, color: k.muted),
                ),
              if (o.kinanPrice != null) Text('${t.kinanPrice}: ${sellerMoney(o.kinanPrice!)}', style: type.body(size: 12, color: k.muted)),
              if (stock != null) Text('${t.stock}: $stock', style: type.body(size: 12, color: k.muted)),
            ],
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              Expanded(
                child: TextField(
                  key: Key('prices.price.$i'),
                  controller: _prices[i],
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(labelText: t.yourPrice(_p.currency), isDense: true),
                ),
              ),
              if (o.costCny != null) ...[
                const SizedBox(width: AppSpacing.md),
                Text(
                  margin == null ? '—' : '$margin%',
                  key: Key('prices.margin.$i'),
                  style: type.body(size: 14, weight: FontWeight.w700, color: marginColor),
                ),
              ],
            ],
          ),
          if (net != null) _NetPreview(net: net, commissionPct: commissionPct, index: i),
        ],
      ),
    );
  }
}

/// Website `num()`: `toLocaleString('en-US', {maximumFractionDigits: 2})`.
String _num(num v) => NumberFormat('#,##0.##', 'en_US').format(v);

/// B5: "Kinan commission (20%): £4.60" and the seller's net per sale — green when positive, red at a loss.
class _NetPreview extends StatelessWidget {
  const _NetPreview({required this.net, required this.commissionPct, required this.index});
  final ({Money commission, Money net, int netPermille}) net;
  final num commissionPct;
  final int index;

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final loss = net.net.minor < 0;
    final tone = loss ? k.bad : k.ok;
    final amount = '${loss ? '' : '+'}${sellerMoney(net.net)}';
    final pct = NumberFormat('0.0', 'en_US').format(net.netPermille / 10);
    return Container(
      key: Key('prices.net.$index'),
      margin: const EdgeInsetsDirectional.only(top: AppSpacing.sm),
      padding: const EdgeInsetsDirectional.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: Color.alphaBlend(tone.withValues(alpha: .09), k.paper),
        border: Border.all(color: tone.withValues(alpha: .45)),
        borderRadius: AppRadius.md,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t.kinanCommissionLine(_num(commissionPct), sellerMoney(net.commission)),
            key: Key('prices.commission.$index'),
            style: type.body(size: 13, color: k.muted).copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
          ),
          const SizedBox(height: 4),
          Text(
            t.netProfitLabel,
            style: type.body(size: 13, weight: FontWeight.w600, color: k.ink),
          ),
          // Amounts stay left-to-right inside Arabic text.
          Directionality(
            textDirection: TextDirection.ltr,
            child: Text(
              '$amount ($pct%)',
              key: Key('prices.netAmount.$index'),
              style: type.display(size: 22, color: tone).copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
            ),
          ),
        ],
      ),
    );
  }
}
