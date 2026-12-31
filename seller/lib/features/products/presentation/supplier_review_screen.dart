// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart' show sellerMoney, yuanText;
import '../../../l10n/seller_localizations.dart';
import '../../../l10n/server_text.dart';
import '../../auth/seller_auth_module.dart';
import '../domain/manual_product.dart' show httpsPhoto;
import '../domain/product_prices.dart';
import '../domain/supplier_import.dart';
import '../products_module.dart';
import 'category_field.dart';

/// Website "Edit before publishing": the supplier's product with the seller's own title, text and prices, then sent
/// to Kinan's review. Nothing is saved before "Submit for review".
class SupplierReviewScreen extends ConsumerStatefulWidget {
  const SupplierReviewScreen({super.key, required this.product});
  final SupplierProduct product;

  @override
  ConsumerState<SupplierReviewScreen> createState() => _SupplierReviewScreenState();
}

class _SupplierReviewScreenState extends ConsumerState<SupplierReviewScreen> {
  SupplierProduct get _p => widget.product;
  late final ProductPrices _sums = _p.prices;
  late final _title = TextEditingController(text: _p.title.length > 200 ? _p.title.substring(0, 200) : _p.title);
  late final _description = TextEditingController(text: _p.description.length > 5000 ? _p.description.substring(0, 5000) : _p.description);
  final _keywords = TextEditingController();
  final _photos = TextEditingController();
  final _markup = TextEditingController();
  late final _prices = [for (final o in _p.options) TextEditingController(text: o.suggested.amountText)];
  String _category = '';
  bool _rights = false;
  bool _busy = false;
  String? _error;

  bool get _taobao => _p.source == LinkSource.taobao;

  @override
  void initState() {
    super.initState();
    _markup.text = ref.read(sellerShopProvider).value?.defaultMarkupText ?? '30';
  }

  @override
  void dispose() {
    for (final c in [_title, _description, _keywords, _photos, _markup, ..._prices]) {
      c.dispose();
    }
    super.dispose();
  }

  void _applyMarkup() => setState(() {
    final pct = num.tryParse(_markup.text.trim()) ?? 0;
    for (final (i, o) in _sums.options.indexed) {
      final price = _sums.withMarkup(o, pct);
      if (price != null) _prices[i].text = price.amountText;
    }
  });

  SupplierListing? _listing(SellerLocalizations t) {
    Null fail(String m) {
      setState(() => _error = m);
      return null;
    }

    final own = _photos.text.split(RegExp(r'\s+')).where((x) => x.isNotEmpty).toList();
    if (_title.text.trim().length < 3) return fail(t.enterTitle);
    if (own.any((u) => !httpsPhoto.hasMatch(u))) return fail(t.photoLinkHttps);
    if (own.isNotEmpty && !_rights) return fail(t.confirmPhotoRights);
    if (_taobao && !_p.withMaterial && own.isEmpty) return fail(t.addOwnPhoto);
    if (_category.isEmpty) return fail(t.chooseCategory);
    final prices = <String, Money>{};
    for (final (i, o) in _p.options.indexed) {
      final price = parsePrice(_prices[i].text, _p.config.currency);
      if (price == null) return fail(t.everyOptionNeedsPrice);
      prices[o.skuId] = price;
    }
    return SupplierListing(
      title: _title.text,
      description: _description.text,
      category: _category,
      keywords: _keywords.text,
      prices: prices,
      ownImages: own,
    );
  }

  Future<void> _submit() async {
    final t = SellerLocalizations.of(context);
    final listing = _listing(t);
    if (listing == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(supplierImportRepositoryProvider).publish(_p, listing);
      if (!mounted) return;
      ref.invalidate(sellerProductsProvider);
      showKToast(context, t.sentForReview);
      Navigator.of(context).popUntil((r) => r.isFirst);
    } catch (e) {
      if (mounted) setState(() => _error = sellerErrorText(context, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final muted = type.body(size: 12, color: k.muted);
    final heading = type.body(size: 14, weight: FontWeight.w700);
    return Scaffold(
      appBar: AppBar(title: Text(t.editBeforePublishing)),
      body: KPage(
        children: [
          const SizedBox(height: AppSpacing.md),
          KPanel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: AppSpacing.sm,
              children: [
                if (_p.images.isNotEmpty)
                  SizedBox(
                    height: 88,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: _p.images.length.clamp(0, 8),
                      separatorBuilder: (_, _) => const SizedBox(width: AppSpacing.sm),
                      itemBuilder: (_, i) => ClipRRect(
                        borderRadius: AppRadius.md,
                        child: ColoredBox(
                          color: k.soft,
                          child: SizedBox.square(dimension: 88, child: NetImage(_p.images[i])),
                        ),
                      ),
                    ),
                  ),
                if (_p.warehouse != null) Text(t.shipsFromWarehouse(_p.warehouse!), style: muted),
                KField(
                  label: t.titleForCustomers,
                  child: TextField(key: const Key('review.title'), controller: _title, maxLength: 200),
                ),
                Text(t.clearTitleHint, style: muted),
                KField(
                  label: t.description,
                  child: TextField(
                    key: const Key('review.description'),
                    controller: _description,
                    maxLength: 5000,
                    minLines: 4,
                    maxLines: 10,
                  ),
                ),
                KField(
                  label: t.searchKeywords,
                  child: TextField(key: const Key('review.keywords'), controller: _keywords, maxLength: 600),
                ),
                Text(t.keywordsHint, style: muted),
                CategoryField(
                  fieldKey: const Key('review.category'),
                  categories: _p.config.categories,
                  value: _category,
                  onChanged: (v) => setState(() => _category = v),
                ),
              ],
            ),
          ),
          if (_taobao) ...[
            const SizedBox(height: AppSpacing.md),
            KPanel(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: AppSpacing.sm,
                children: [
                  if (!_p.withMaterial) Text(t.noSupplierPhotos, key: const Key('review.noPhotos')),
                  KField(
                    label: t.ownPhotoLinks,
                    child: TextField(
                      key: const Key('review.photos'),
                      controller: _photos,
                      minLines: 2,
                      maxLines: 5,
                      keyboardType: TextInputType.multiline,
                      textDirection: TextDirection.ltr,
                      decoration: const InputDecoration(hintText: 'https://…', hintTextDirection: TextDirection.ltr),
                    ),
                  ),
                  Material(
                    type: MaterialType.transparency,
                    child: CheckboxListTile(
                      key: const Key('review.rights'),
                      contentPadding: EdgeInsetsDirectional.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                      value: _rights,
                      title: Text(t.ownPhotosConfirm, style: type.body(size: 14)),
                      onChanged: (v) => setState(() => _rights = v ?? false),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: AppSpacing.md),
          KPanel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(t.prices, style: heading),
                if (_taobao)
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(t.markup, style: muted),
                      SizedBox(
                        width: 72,
                        child: TextField(
                          key: const Key('review.markup'),
                          controller: _markup,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(suffixText: '%', isDense: true),
                        ),
                      ),
                      KButton(
                        key: const Key('review.applyMarkup'),
                        label: t.applyToAll,
                        small: true,
                        variant: KButtonVariant.quiet,
                        onPressed: _applyMarkup,
                      ),
                    ],
                  ),
                for (var i = 0; i < _p.options.length; i++) _option(context, i),
              ],
            ),
          ),
          if (_error != null) ...[const SizedBox(height: AppSpacing.md), KErrorText(_error!, key: const Key('review.error'))],
          const SizedBox(height: AppSpacing.md),
          KButton(key: const Key('review.submit'), label: t.submitForReview, block: true, busy: _busy, onPressed: _busy ? null : _submit),
          const SizedBox(height: AppSpacing.sm),
          Text(t.kinanReviewsNew, style: type.body(size: 13, color: k.muted)),
        ],
      ),
    );
  }

  Widget _option(BuildContext context, int i) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final o = _p.options[i];
    final converted = _sums.cost(_sums.options[i]);
    final price = parsePrice(_prices[i].text, _p.config.currency);
    final margin = price == null ? null : _sums.marginPct(_sums.options[i], price);
    final cost = _taobao ? '¥${yuanText(o.cost)}${converted == null ? '' : ' (${sellerMoney(converted)})'}' : sellerMoney(o.cost);
    return Padding(
      key: Key('review.option.$i'),
      padding: const EdgeInsetsDirectional.only(top: AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 6,
        children: [
          Text(o.label ?? t.standardOption, style: type.body(size: 14, weight: FontWeight.w600)),
          Text(
            [
              '${t.supplierCost}: $cost',
              if (o.stock != null) '${t.stock}: ${o.stock! >= 200 ? '200+' : o.stock}',
              if (_taobao) '${t.marginLabel}: ${margin == null ? '—' : '$margin%'}',
            ].join(' · '),
            key: Key('review.numbers.$i'),
            style: type.body(size: 12, color: margin != null && marginLevel(margin) == MarginLevel.low ? k.bad : k.muted),
          ),
          TextField(
            key: Key('review.price.$i'),
            controller: _prices[i],
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(labelText: t.yourPrice(_p.config.currency), isDense: true),
          ),
        ],
      ),
    );
  }
}
