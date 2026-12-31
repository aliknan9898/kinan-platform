// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/seller_localizations.dart';
import '../../auth/domain/seller_account.dart';
import '../../auth/seller_auth_module.dart';
import '../domain/manual_product.dart';
import '../domain/product_prices.dart' show parsePrice;
import '../products_module.dart';
import 'category_field.dart';

/// Website `manualForm()`: add a product by hand (Taobao or AliExpress as the source) or edit one of the seller's
/// manual / AliExpress products. New products and changed titles, descriptions or photos go to Kinan's review.
/// Photos are https links here; picking photos on the phone waits for the owner-approved photo picker (S-12).
class ManualProductScreen extends ConsumerWidget {
  const ManualProductScreen({super.key, this.productId, this.draft});
  final String? productId;

  /// A new product already partly filled in from a pasted link.
  final ManualProduct? draft;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = SellerLocalizations.of(context);
    final shop = ref.watch(sellerShopProvider).value;
    final data = ref.watch(manualFormProvider(productId));
    return Scaffold(
      appBar: AppBar(title: Text(productId == null ? t.addManually : t.editProduct)),
      body: shop != null && shop.status != ShopStatus.active
          ? KPage(
              children: [
                const SizedBox(height: AppSpacing.lg),
                KErrorText(t.shopNotActiveForProducts),
              ],
            )
          : switch (data) {
              AsyncData(:final value) => _ManualForm(
                config: value.$1,
                product: draft ?? value.$2,
                askSource: draft == null || draft!.source == ManualSource.aliexpress,
              ),
              AsyncError(:final error) => ErrorView(error: error, onRetry: () => ref.invalidate(manualFormProvider(productId))),
              _ => const LoadingView(),
            },
    );
  }
}

// A legacy single-option envelope is safe to display, but publishManual
// matches existing SKU ids by the original props string.
String _displayName(String raw) {
  if (!raw.trimLeft().startsWith('{')) return raw;
  try {
    final decoded = jsonDecode(raw);
    if (decoded is Map && decoded.length == 1 && decoded['Option'] is String) {
      final label = (decoded['Option'] as String).trim();
      if (label.isNotEmpty) return label;
    }
  } on FormatException {
    // Preserve free text.
  }
  return raw;
}

class _VariantFields {
  _VariantFields(ManualVariant v)
    : original = v.name,
      name = TextEditingController(text: _displayName(v.name)),
      price = TextEditingController(text: v.price?.amountText ?? ''),
      stock = TextEditingController(text: '${v.stock}'),
      cost = TextEditingController(text: v.cost?.amountText ?? '');
  final String original;
  final TextEditingController name;
  final TextEditingController price;
  final TextEditingController stock;
  final TextEditingController cost;

  void dispose() {
    name.dispose();
    price.dispose();
    stock.dispose();
    cost.dispose();
  }
}

class _ManualForm extends ConsumerStatefulWidget {
  const _ManualForm({required this.config, required this.product, required this.askSource});
  final ManualFormConfig config;
  final ManualProduct product;

  /// False for a link from another site: it is neither Taobao nor AliExpress.
  final bool askSource;

  @override
  ConsumerState<_ManualForm> createState() => _ManualFormState();
}

class _ManualFormState extends ConsumerState<_ManualForm> {
  late ManualSource _source = widget.product.source;
  late final _link = TextEditingController(text: widget.product.sourceLink);
  late final _title = TextEditingController(text: widget.product.title);
  late final _description = TextEditingController(text: widget.product.description);
  late final _titleAr = TextEditingController(text: widget.product.titleAr);
  late final _descriptionAr = TextEditingController(text: widget.product.descriptionAr);
  late final _keywords = TextEditingController(text: widget.product.keywords);
  late final _weight = TextEditingController(text: widget.product.weightKg);
  final _photoLink = TextEditingController();
  late final List<String> _images = [...widget.product.images];
  late final List<_VariantFields> _variants = [for (final v in widget.product.variants) _VariantFields(v)];
  late String _category = widget.config.categories.any((c) => c.id == widget.product.category) ? widget.product.category : '';
  bool _busy = false;
  String? _error;

  /// Shown under the photo link field, where the seller is typing.
  String? _photoError;

  ManualProduct get _p => widget.product;

  @override
  void dispose() {
    for (final c in [_link, _title, _description, _titleAr, _descriptionAr, _keywords, _weight, _photoLink]) {
      c.dispose();
    }
    for (final v in _variants) {
      v.dispose();
    }
    super.dispose();
  }

  void _addPhoto() {
    final t = SellerLocalizations.of(context);
    final link = _photoLink.text.trim();
    if (link.isEmpty) return;
    if (!httpsPhoto.hasMatch(link)) return setState(() => _photoError = t.photoLinkHttps);
    if (_images.length >= 6) return setState(() => _photoError = t.upToSixPhotos);
    setState(() {
      _images.add(link);
      _photoLink.clear();
      _photoError = null;
    });
  }

  /// The website's checks before sending (the server checks the same and answers with its own message).
  ManualProduct? _read(SellerLocalizations t) {
    Null fail(String m) {
      setState(() => _error = m);
      return null;
    }

    if (_title.text.trim().length < 3) return fail(t.enterTitle);
    if (_images.isEmpty) return fail(t.addOnePhoto);
    if (_category.isEmpty) return fail(t.chooseCategory);
    final weight = _weight.text.trim();
    if (weight.isNotEmpty) {
      final w = num.tryParse(weight.replaceAll(',', '.'));
      if (w == null || w <= 0 || w >= 100) return fail(t.invalidWeight);
    }
    final costCurrency = _source == ManualSource.aliexpress ? widget.config.currency : 'CNY';
    final variants = <ManualVariant>[];
    for (final (i, v) in _variants.indexed) {
      final name = v.name.text.trim();
      final price = parsePrice(v.price.text, widget.config.currency);
      if (price == null) return fail(t.enterPriceFor(name.isEmpty ? t.optionNumber(i + 1) : name));
      if (_variants.length > 1 && name.isEmpty) return fail(t.nameEveryOption);
      final stockText = v.stock.text.trim();
      final stock = stockText.isEmpty ? 99 : int.tryParse(stockText);
      if (stock == null || stock < 0) return fail(t.invalidStock);
      final costText = v.cost.text.trim();
      Money? cost;
      if (costText.isNotEmpty) {
        cost = costText == '0' ? Money(0, costCurrency) : parsePrice(costText, costCurrency);
        if (cost == null) return fail(t.invalidCost);
      }
      variants.add(
        ManualVariant(name: name == _displayName(v.original) ? v.original : name, price: price, stock: stock.clamp(0, 99999), cost: cost),
      );
    }
    return ManualProduct(
      id: _p.id,
      source: _source,
      sourceLink: _link.text,
      title: _title.text,
      description: _description.text,
      titleAr: _titleAr.text,
      descriptionAr: _descriptionAr.text,
      keywords: _keywords.text,
      category: _category,
      weightKg: weight.replaceAll(',', '.'),
      images: _images,
      variants: variants,
    );
  }

  Future<void> _submit() async {
    final t = SellerLocalizations.of(context);
    final product = _read(t);
    if (product == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final status = await ref.read(manualProductRepositoryProvider).submit(product);
      if (!mounted) return;
      ref.invalidate(sellerProductsProvider);
      showKToast(context, status == 'pending_review' ? t.sentForReview : t.saved);
      // From a pasted link: the link page is done too.
      widget.askSource || _source == ManualSource.aliexpress
          ? Navigator.of(context).pop(true)
          : Navigator.of(context).popUntil((r) => r.isFirst);
    } catch (e) {
      if (mounted) setState(() => _error = errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final stack = MediaQuery.sizeOf(context).width < 360 || MediaQuery.textScalerOf(context).scale(14) > 17;
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final currency = widget.config.currency;
    final hint = _source == ManualSource.aliexpress
        ? t.aliexpressShipsDirect(widget.config.aliexpressDeliveryDays ?? '7–15', currency)
        : t.taobaoShipsWarehouse;
    final muted = type.body(size: 12, color: k.muted);
    return KPage(
      children: [
        const SizedBox(height: AppSpacing.md),
        KPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (widget.askSource) ...[
                Text(t.whereFrom, style: type.body(size: 14, weight: FontWeight.w700)),
                const SizedBox(height: 6),
                KSegmented<ManualSource>(
                  values: ManualSource.values,
                  labels: [_p.isNew ? t.taobao : t.supplierPlatform, t.aliexpress],
                  selected: _source,
                  onChanged: (s) => setState(() => _source = s),
                ),
                const SizedBox(height: 4),
                Text(hint, style: muted),
                const SizedBox(height: AppSpacing.md),
              ],
              KField(
                label: _source == ManualSource.aliexpress
                    ? t.aliexpressLink
                    : (_p.isNew && widget.askSource ? t.taobaoLink : t.supplierLink),
                child: TextField(
                  key: const Key('manual.link'),
                  controller: _link,
                  maxLength: 500,
                  keyboardType: TextInputType.url,
                  decoration: InputDecoration(hintText: t.pasteProductLink, counterText: ''),
                ),
              ),
              Text(t.onlyKinanSeesLink, style: muted),
              const SizedBox(height: AppSpacing.md),
              KField(
                label: t.titleForCustomers,
                child: TextField(key: const Key('manual.title'), controller: _title, maxLength: 200),
              ),
              const SizedBox(height: AppSpacing.sm),
              Text(t.photos, style: type.body(size: 14, weight: FontWeight.w700)),
              Text(t.photosHint, style: muted),
              const SizedBox(height: 6),
              if (_images.isEmpty)
                Text(t.noPhotosYet, style: muted)
              else
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.sm,
                  children: [
                    for (final (i, u) in _images.indexed)
                      Stack(
                        clipBehavior: Clip.none,
                        children: [
                          ClipRRect(
                            borderRadius: AppRadius.md,
                            child: ColoredBox(
                              color: k.soft,
                              child: SizedBox.square(dimension: 72, child: _Photo(u)),
                            ),
                          ),
                          PositionedDirectional(
                            top: -6,
                            end: -6,
                            child: IconButton.filled(
                              key: Key('manual.photo.$i.remove'),
                              tooltip: t.removePhoto,
                              iconSize: 14,
                              constraints: const BoxConstraints.tightFor(width: 24, height: 24),
                              padding: EdgeInsetsDirectional.zero,
                              onPressed: () => setState(() => _images.removeAt(i)),
                              icon: const Icon(Icons.close),
                            ),
                          ),
                        ],
                      ),
                  ],
                ),
              const SizedBox(height: AppSpacing.sm),
              if (_images.length < 6)
                Flex(
                  direction: stack ? Axis.vertical : Axis.horizontal,
                  crossAxisAlignment: stack ? CrossAxisAlignment.stretch : CrossAxisAlignment.center,
                  children: [
                    Flexible(
                      flex: stack ? 0 : 1,
                      fit: FlexFit.tight,
                      child: TextField(
                        key: const Key('manual.photoLink'),
                        controller: _photoLink,
                        keyboardType: TextInputType.url,
                        decoration: InputDecoration(hintText: t.photoLinkHint, isDense: true),
                        onSubmitted: (_) => _addPhoto(),
                      ),
                    ),
                    const SizedBox(height: 8, width: AppSpacing.sm),
                    KButton(
                      key: const Key('manual.addPhoto'),
                      label: t.addPhotoLink,
                      small: true,
                      variant: KButtonVariant.quiet,
                      onPressed: _addPhoto,
                    ),
                  ],
                ),
              if (_photoError != null) KErrorText(_photoError!),
              Text(t.photoRights, style: muted),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        KPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(t.optionsAndPrices, style: type.body(size: 14, weight: FontWeight.w700)),
              Text(t.optionsHint, style: muted),
              for (final (i, v) in _variants.indexed) _variant(context, i, v, currency),
              const SizedBox(height: AppSpacing.sm),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: KButton(
                  key: const Key('manual.addOption'),
                  label: t.addOption,
                  small: true,
                  variant: KButtonVariant.ghost,
                  onPressed: _variants.length >= 30
                      ? null
                      : () => setState(
                          () => _variants.add(_VariantFields(ManualVariant(price: parsePrice(_variants.first.price.text, currency)))),
                        ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        KPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              CategoryField(
                fieldKey: const Key('manual.category'),
                categories: widget.config.categories,
                value: _category,
                onChanged: (v) => setState(() => _category = v),
              ),
              const SizedBox(height: AppSpacing.sm),
              KField(
                label: t.weightPerItem,
                child: TextField(
                  key: const Key('manual.weight'),
                  controller: _weight,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: const InputDecoration(hintText: '0.6'),
                ),
              ),
              Text(t.weightHint, style: muted),
              const SizedBox(height: AppSpacing.md),
              KField(
                label: t.description,
                child: TextField(
                  key: const Key('manual.description'),
                  controller: _description,
                  maxLength: 5000,
                  minLines: 4,
                  maxLines: 10,
                ),
              ),
              KField(
                label: t.searchKeywords,
                child: TextField(key: const Key('manual.keywords'), controller: _keywords, maxLength: 600),
              ),
              Text(t.keywordsHint, style: muted),
              const SizedBox(height: AppSpacing.sm),
              KDisclosure(
                key: const Key('manual.arabic'),
                title: t.arabicTitleDescription,
                initiallyExpanded: _p.titleAr.isNotEmpty || _p.descriptionAr.isNotEmpty,
                children: [
                  Text(t.arabicHint, style: muted),
                  const SizedBox(height: AppSpacing.sm),
                  KField(
                    label: t.arabicTitle,
                    child: TextField(
                      key: const Key('manual.titleAr'),
                      controller: _titleAr,
                      maxLength: 300,
                      textDirection: TextDirection.rtl,
                    ),
                  ),
                  KField(
                    label: t.arabicDescription,
                    child: TextField(
                      key: const Key('manual.descriptionAr'),
                      controller: _descriptionAr,
                      maxLength: 6000,
                      minLines: 3,
                      maxLines: 8,
                      textDirection: TextDirection.rtl,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        if (_error != null) ...[const SizedBox(height: AppSpacing.md), KErrorText(_error!)],
        const SizedBox(height: AppSpacing.md),
        KButton(
          key: const Key('manual.submit'),
          label: _p.isNew ? t.submitForReview : t.saveChanges,
          block: true,
          busy: _busy,
          onPressed: _busy ? null : _submit,
        ),
        const SizedBox(height: AppSpacing.sm),
        Text(t.kinanReviewsNew, style: type.body(size: 13, color: k.muted)),
      ],
    );
  }

  Widget _variant(BuildContext context, int i, _VariantFields v, String currency) {
    final stack = MediaQuery.sizeOf(context).width < 360 || MediaQuery.textScalerOf(context).scale(14) > 17;
    final t = SellerLocalizations.of(context);
    final costLabel = _source == ManualSource.aliexpress ? '${t.cost} $currency' : '${t.cost} ¥';
    InputDecoration dec(String label, {String? hint}) => InputDecoration(labelText: label, hintText: hint, isDense: true);
    return Padding(
      key: Key('manual.option.$i'),
      padding: const EdgeInsetsDirectional.only(top: AppSpacing.md),
      child: Column(
        children: [
          Row(
            children: [
              Expanded(
                child: TextField(
                  key: Key('manual.option.$i.name'),
                  controller: v.name,
                  maxLength: 80,
                  decoration: dec(
                    _variants.length > 1 ? t.option : '${t.option} ${t.optional}',
                    hint: t.optionHint,
                  ).copyWith(counterText: ''),
                ),
              ),
              if (_variants.length > 1)
                IconButton(
                  key: Key('manual.option.$i.remove'),
                  tooltip: t.removeOption,
                  onPressed: () => setState(() => _variants.removeAt(i).dispose()),
                  icon: const Icon(Icons.close),
                ),
            ],
          ),
          const SizedBox(height: 6),
          Flex(
            direction: stack ? Axis.vertical : Axis.horizontal,
            crossAxisAlignment: stack ? CrossAxisAlignment.stretch : CrossAxisAlignment.center,
            children: [
              Flexible(
                flex: stack ? 0 : 1,
                fit: FlexFit.tight,
                child: TextField(
                  key: Key('manual.option.$i.price'),
                  controller: v.price,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: dec('${t.price} $currency'),
                ),
              ),
              const SizedBox(height: 8, width: AppSpacing.sm),
              Flexible(
                flex: stack ? 0 : 1,
                fit: FlexFit.tight,
                child: TextField(
                  key: Key('manual.option.$i.stock'),
                  controller: v.stock,
                  keyboardType: TextInputType.number,
                  decoration: dec(t.stock),
                ),
              ),
              const SizedBox(height: 8, width: AppSpacing.sm),
              Flexible(
                flex: stack ? 0 : 1,
                fit: FlexFit.tight,
                child: TextField(
                  key: Key('manual.option.$i.cost'),
                  controller: v.cost,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: dec(costLabel, hint: t.optShort),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// A product photo: an https link, or a photo the website uploaded (`data:image/…;base64,…`).
class _Photo extends StatelessWidget {
  const _Photo(this.url);
  final String url;

  @override
  Widget build(BuildContext context) {
    if (url.startsWith('data:image/')) {
      try {
        return Image.memory(UriData.parse(url).contentAsBytes(), fit: BoxFit.cover, gaplessPlayback: true);
      } on FormatException {
        return const SizedBox.shrink();
      }
    }
    return NetImage(url);
  }
}
