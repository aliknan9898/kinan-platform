// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/shell_tab.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../catalog/catalog_module.dart';

/// Saved items (`savedPage()` / `#/saved`): price now, "Price dropped from …", out of stock, Remove.
class SavedScreen extends ConsumerWidget {
  const SavedScreen({super.key});

  static const routeName = '/saved';
  static Route<void> route() => MaterialPageRoute<void>(
    settings: const RouteSettings(name: routeName),
    builder: (_) => const SavedScreen(),
  );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final items = ref.watch(savedItemsProvider);
    final prices = ref.watch(displayPricesProvider).value;
    return StorePage(
      child: RefreshIndicator(
        onRefresh: () => ref.refresh(savedItemsProvider.future).then((_) {}, onError: (_) {}),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.xxl),
          children: [
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: KBackLink(label: t.acBackToAccount, onTap: () => Navigator.of(context).maybePop()),
            ),
            const SizedBox(height: 6),
            Text(t.acSavedItems, style: type.h1),
            const SizedBox(height: 6),
            Text(t.acSavedIntro, style: type.body(color: k.muted)),
            const SizedBox(height: 16),
            switch (items) {
              AsyncData(:final value) when value.isEmpty => KEmptyState(
                key: const Key('saved.empty'),
                art: KArt.heart,
                title: t.acNothingSaved,
                message: t.acNothingSavedSub,
                action: KButton(label: t.cartBrowse, onPressed: () => ref.read(shellTabProvider.notifier).show(ShellTab.shop)),
              ),
              AsyncData(:final value) => KPanel(
                padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.panel),
                child: Column(
                  children: [
                    for (var i = 0; i < value.length; i++)
                      Container(
                        key: Key('saved.${value[i].listingId}'),
                        padding: const EdgeInsetsDirectional.symmetric(vertical: 12),
                        decoration: BoxDecoration(
                          border: i == value.length - 1 ? null : Border(bottom: BorderSide(color: k.line)),
                        ),
                        child: Row(
                          spacing: 12,
                          children: [
                            ClipRRect(
                              borderRadius: AppRadius.md,
                              child: SizedBox.square(dimension: 72, child: NetImage(value[i].imageUrl, decodeWidth: 72)),
                            ),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                spacing: 4,
                                children: [
                                  InkWell(
                                    onTap: () => Navigator.of(context).push(CatalogRoutes.product(value[i].listingId)),
                                    child: Text(
                                      value[i].titleFor(lang),
                                      maxLines: 3,
                                      overflow: TextOverflow.ellipsis,
                                      style: type.body(weight: FontWeight.w600),
                                    ),
                                  ),
                                  if (!value[i].inStock) Text(t.productOutOfStock, style: type.body(size: 13, color: k.muted)),
                                  if (value[i].dropped && prices != null)
                                    Text(
                                      t.acPriceDropped(formatMoney(prices.show(value[i].priceWhenSaved!))),
                                      style: type.body(size: 13, weight: FontWeight.w600, color: k.ok),
                                    ),
                                ],
                              ),
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                if (value[i].price != null && prices != null)
                                  Text(formatMoney(prices.show(value[i].price!)), style: type.body(weight: FontWeight.w700)),
                                KButton(
                                  key: Key('saved.remove.${value[i].listingId}'),
                                  label: t.cartRemove,
                                  small: true,
                                  variant: KButtonVariant.quiet,
                                  onPressed: () async {
                                    try {
                                      await ref.read(catalogRepositoryProvider).setSaved(value[i].listingId, saved: false);
                                    } catch (_) {}
                                    ref.invalidate(savedItemsProvider);
                                  },
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
              AsyncError(:final error) => ErrorView(error: error, onRetry: () => ref.invalidate(savedItemsProvider)),
              _ => const KSkeleton(height: 200),
            },
          ],
        ),
      ),
    );
  }
}
