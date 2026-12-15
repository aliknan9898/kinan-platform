// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/seller_ui.dart' show sellerMoney;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/seller_localizations.dart';
import '../../auth/seller_auth_module.dart';
import '../../products/domain/product_prices.dart' show parsePrice;
import '../catalog_module.dart';
import '../domain/kinan_catalog.dart';

/// Website `catalogAdd()`: photos, other shops selling it, one price per option (Kinan's suggestion first) with the
/// profit before Kinan's commission, then "Add to my shop" — the product is live right away.
class CatalogAddScreen extends ConsumerWidget {
  const CatalogAddScreen({super.key, required this.productId});
  final String productId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = SellerLocalizations.of(context);
    final data = ref.watch(catalogDetailsProvider(productId));
    return Scaffold(
      appBar: AppBar(title: Text(t.addToMyShop)),
      body: switch (data) {
        AsyncData(:final value) => _AddForm(details: value),
        AsyncError(:final error) => ErrorView(error: error, onRetry: () => ref.invalidate(catalogDetailsProvider(productId))),
        _ => const LoadingView(),
      },
    );
  }
}

class _AddForm extends ConsumerStatefulWidget {
  const _AddForm({required this.details});
  final CatalogDetails details;

  @override
  ConsumerState<_AddForm> createState() => _AddFormState();
}

class _AddFormState extends ConsumerState<_AddForm> {
  late final List<TextEditingController> _prices = [
    for (final o in widget.details.options) TextEditingController(text: o.suggestedPrice.amountText),
  ];
  bool _busy = false;
  String? _error;

  CatalogDetails get _d => widget.details;

  @override
  void dispose() {
    for (final c in _prices) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _add() async {
    final t = SellerLocalizations.of(context);
    final prices = <String, Money>{};
    for (var i = 0; i < _d.options.length; i++) {
      final o = _d.options[i];
      final price = parsePrice(_prices[i].text, o.kinanPrice.currency);
      if (price == null) return setState(() => _error = t.everyOptionNeedsPrice);
      if (price.minor <= o.kinanPrice.minor) return setState(() => _error = t.priceAboveKinan(sellerMoney(o.kinanPrice)));
      prices[o.skuId] = price;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(kinanCatalogRepositoryProvider).add(_d.id, prices);
      if (!mounted) return;
      showKToast(context, t.addedToShop);
      Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) setState(() => _error = errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final commission = ref.watch(sellerShopProvider).value?.profitCommissionPct ?? 20;
    return KPage(
      children: [
        const SizedBox(height: AppSpacing.md),
        Text(_d.title, style: type.body(size: 16, weight: FontWeight.w700)),
        if (_d.competing.isNotEmpty) ...[
          const SizedBox(height: AppSpacing.md),
          KPanel(
            key: const Key('catalogAdd.offers'),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(t.otherStoresSelling, style: type.body(size: 14, weight: FontWeight.w700)),
                const SizedBox(height: 4),
                for (final o in _d.competing) Text('• ${o.shopName} · ${sellerMoney(o.price)}', style: type.body(size: 13)),
                const SizedBox(height: 4),
                Text(t.youCanStillAdd, style: type.body(size: 12, color: k.muted)),
              ],
            ),
          ),
        ],
        if (_d.images.isNotEmpty) ...[
          const SizedBox(height: AppSpacing.md),
          SizedBox(
            height: 88,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: _d.images.length.clamp(0, 6),
              separatorBuilder: (_, _) => const SizedBox(width: AppSpacing.sm),
              itemBuilder: (_, i) => ClipRRect(
                borderRadius: AppRadius.md,
                child: ColoredBox(
                  color: k.soft,
                  child: SizedBox.square(dimension: 88, child: NetImage(_d.images[i])),
                ),
              ),
            ),
          ),
        ],
        const SizedBox(height: AppSpacing.md),
        KPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var i = 0; i < _d.options.length; i++) _option(context, i),
              const SizedBox(height: AppSpacing.sm),
              Text(
                [t.profitNote(commission.toString()), if (_d.deliveryDays != null) t.deliveryToCustomer(_d.deliveryDays!)].join(' '),
                style: type.body(size: 12, color: k.muted),
              ),
            ],
          ),
        ),
        if (_error != null) ...[const SizedBox(height: AppSpacing.md), KErrorText(_error!)],
        const SizedBox(height: AppSpacing.md),
        KButton(key: const Key('catalogAdd.go'), label: t.addToMyShop, block: true, busy: _busy, onPressed: _busy ? null : _add),
      ],
    );
  }

  Widget _option(BuildContext context, int i) {
    final stack = MediaQuery.sizeOf(context).width < 360 || MediaQuery.textScalerOf(context).scale(14) > 17;
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final o = _d.options[i];
    final price = parsePrice(_prices[i].text, o.kinanPrice.currency);
    final profit = price == null ? null : Money(price.minor - o.kinanPrice.minor, o.kinanPrice.currency);
    return Padding(
      key: Key('catalogAdd.option.$i'),
      padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(o.label == 'Standard' ? t.standardOption : o.label, style: type.body(size: 14, weight: FontWeight.w600)),
          Text('${t.kinanPrice}: ${sellerMoney(o.kinanPrice)}', style: type.body(size: 12, color: k.muted)),
          const SizedBox(height: 6),
          Flex(
            direction: stack ? Axis.vertical : Axis.horizontal,
            crossAxisAlignment: stack ? CrossAxisAlignment.stretch : CrossAxisAlignment.center,
            children: [
              Flexible(
                flex: stack ? 0 : 1,
                fit: FlexFit.tight,
                child: TextField(
                  key: Key('catalogAdd.price.$i'),
                  controller: _prices[i],
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(labelText: t.yourPrice(o.kinanPrice.currency), isDense: true),
                ),
              ),
              const SizedBox(height: 8, width: AppSpacing.md),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(t.yourProfit, style: type.body(size: 11, color: k.muted)),
                  Text(
                    profit == null ? '—' : sellerMoney(profit),
                    key: Key('catalogAdd.profit.$i'),
                    style: type.body(size: 14, weight: FontWeight.w700, color: (profit?.minor ?? 0) > 0 ? k.ok : k.bad),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }
}
