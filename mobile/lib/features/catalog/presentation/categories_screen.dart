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
import 'home_3d.dart';
import '../domain/storefront.dart';

/// The Categories tab (A20): every category that has products deliverable to the chosen country, with its count.
class CategoriesScreen extends ConsumerWidget {
  const CategoriesScreen({super.key});
  static const routeName = '/categories';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final k = context.k;
    final type = KinanType.of(context);
    final cats = ref.watch(categoriesProvider);
    return StorePage(
      child: RefreshIndicator.adaptive(
        color: k.jadeText,
        onRefresh: () => ref.refresh(categoriesProvider.future),
        child: cats.when(
          loading: () => GridView.count(
            key: const Key('categories.loading'),
            padding: const EdgeInsetsDirectional.all(AppSpacing.page),
            crossAxisCount: 2,
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            childAspectRatio: 2.4,
            children: [for (var i = 0; i < 8; i++) const KSkeleton(radius: AppRadius.lg)],
          ),
          error: (e, _) => ListView(
            children: [ErrorView(error: e, onRetry: () => ref.invalidate(categoriesProvider))],
          ),
          data: (list) => list.isEmpty
              ? ListView(
                  children: [
                    KEmptyState(key: const Key('categories.empty'), art: KArt.search, title: t.productsTitle, message: t.errorGeneric),
                  ],
                )
              : ListView(
                  key: const Key('categories.list'),
                  padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 12, AppSpacing.page, kBottomGap),
                  children: [
                    Text(t.navCategories, style: type.h2),
                    const SizedBox(height: 12),
                    GridView.count(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      crossAxisCount: 2,
                      mainAxisSpacing: 12,
                      crossAxisSpacing: 12,
                      childAspectRatio: 2.4,
                      children: [for (final c in list) _CategoryTile(category: c, label: c.nameFor(lang))],
                    ),
                  ],
                ),
        ),
      ),
    );
  }
}

const double kBottomGap = 32;

class _CategoryTile extends StatelessWidget {
  const _CategoryTile({required this.category, required this.label});
  final Category category;
  final String label;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    return KRaised(
      child: Material(
        color: k.surface,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadius.lg,
          side: BorderSide(color: k.line),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          key: Key('categories.${category.id}'),
          onTap: () => Navigator.of(context).push(CatalogRoutes.category(category.id)),
          child: Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(12, 8, 6, 8),
            child: Row(
              spacing: 4,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: type.body(weight: FontWeight.w600),
                      ),
                      Text(
                        '${category.count}',
                        style: type.body(size: 12, color: k.muted).copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
                      ),
                    ],
                  ),
                ),
                HomeArt(departmentArt(category.id), height: 46),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
