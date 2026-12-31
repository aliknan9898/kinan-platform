// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart';
import '../../../l10n/seller_localizations.dart';
import '../../products/products_module.dart';
import '../catalog_module.dart';
import '../domain/kinan_catalog.dart';

/// Website `catalogPage()`: search, department, a grid of Kinan's products with the Kinan price, "Add to my shop".
class KinanCatalogScreen extends ConsumerStatefulWidget {
  const KinanCatalogScreen({super.key, this.query = ''});

  /// The search it opens with.
  final String query;

  @override
  ConsumerState<KinanCatalogScreen> createState() => _KinanCatalogScreenState();
}

class _KinanCatalogScreenState extends ConsumerState<KinanCatalogScreen> {
  late final _search = TextEditingController(text: widget.query);
  late CatalogQuery _query = (q: widget.query, dept: '', page: 1);

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  void _go({String? dept, int page = 1}) => setState(() => _query = (q: _search.text.trim(), dept: dept ?? _query.dept, page: page));

  Future<void> _add(CatalogItem item) async {
    final added = await Navigator.of(context).push(MaterialPageRoute<bool>(builder: (_) => CatalogAddScreen(productId: item.id)));
    if (mounted && (added ?? false)) {
      ref.invalidate(kinanCatalogProvider(_query));
      ref.invalidate(sellerProductsProvider);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final data = ref.watch(kinanCatalogProvider(_query));
    final departments = data.value?.departments ?? const <CatalogDepartment>[];
    return Scaffold(
      appBar: AppBar(title: Text(t.kinanCatalogTitle)),
      body: KPage(
        onRefresh: () => ref.refresh(kinanCatalogProvider(_query).future),
        children: [
          const SizedBox(height: AppSpacing.md),
          if (data.value != null) Text(t.catalogIntro(data.value!.total), style: type.body(size: 13, color: k.muted)),
          const SizedBox(height: AppSpacing.md),
          Row(
            children: [
              Expanded(
                child: TextField(
                  key: const Key('catalog.search'),
                  controller: _search,
                  textInputAction: TextInputAction.search,
                  onSubmitted: (_) => _go(),
                  decoration: InputDecoration(hintText: t.searchProducts, isDense: true),
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              KButton(key: const Key('catalog.go'), label: t.search, small: true, onPressed: _go),
            ],
          ),
          if (departments.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.sm),
            DropdownButton<String>(
              key: const Key('catalog.dept'),
              isExpanded: true,
              value: departments.any((d) => d.id == _query.dept) ? _query.dept : '',
              items: [
                DropdownMenuItem(value: '', child: Text(t.allDepartments)),
                for (final d in departments) DropdownMenuItem(value: d.id, child: Text(d.name)),
              ],
              onChanged: (v) => _go(dept: v ?? ''),
            ),
          ],
          const SizedBox(height: AppSpacing.md),
          ...data.when(
            loading: () => const [SizedBox(height: 240, child: LoadingView())],
            error: (e, _) => [ErrorView(error: e, onRetry: () => ref.invalidate(kinanCatalogProvider(_query)))],
            data: (page) => [
              if (page.items.isEmpty)
                KEmptyState(key: const Key('catalog.empty'), art: KArt.search, title: t.nothingFound, message: t.catalogEmptyHint)
              else
                LayoutBuilder(
                  builder: (context, box) {
                    final width = MediaQuery.textScalerOf(context).scale(14) > 17 || box.maxWidth < 330
                        ? box.maxWidth
                        : (box.maxWidth - AppSpacing.md) / 2;
                    return Wrap(
                      spacing: AppSpacing.md,
                      runSpacing: AppSpacing.md,
                      children: [
                        for (final x in page.items)
                          SizedBox(
                            width: width,
                            child: _CatalogTile(item: x, onAdd: () => _add(x)),
                          ),
                      ],
                    );
                  },
                ),
              SellerPager(
                page: page.page,
                pages: page.pages,
                onPage: (n) => _go(page: n),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _CatalogTile extends StatelessWidget {
  const _CatalogTile({required this.item, required this.onAdd});
  final CatalogItem item;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final x = item;
    return KPanel(
      key: Key('catalog.${x.id}'),
      padding: const EdgeInsetsDirectional.all(AppSpacing.sm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AspectRatio(
            aspectRatio: 1,
            child: ClipRRect(
              borderRadius: AppRadius.md,
              child: ColoredBox(color: k.soft, child: x.imageUrl == null ? null : NetImage(x.imageUrl)),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            x.title,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: type.body(size: 13, weight: FontWeight.w600),
          ),
          const SizedBox(height: 2),
          Text(
            [
              '${t.kinanPrice} ${sellerMoney(x.kinanPrice)}${x.options > 1 ? ' ${t.priceFrom}' : ''}',
              if (x.deliveryDays != null) t.deliveryDays(x.deliveryDays!),
            ].join(' · '),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: type.body(size: 12, color: k.muted),
          ),
          const SizedBox(height: AppSpacing.sm),
          if (x.added)
            KPill(t.inYourShop, tone: PillTone.ok)
          else
            KButton(key: Key('catalog.${x.id}.add'), label: t.addToMyShop, small: true, block: true, onPressed: onAdd),
        ],
      ),
    );
  }
}
