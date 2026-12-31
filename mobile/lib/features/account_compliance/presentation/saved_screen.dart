// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/money/money.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/shell_tab.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../catalog/catalog_module.dart';
import '../../catalog/domain/product.dart';

/// Saved items (`savedPage()` / `#/saved`): raised cards two in a row, what got cheaper and by how much, a filter for
/// those, sold-out items, and Undo after removing one.
class SavedScreen extends ConsumerStatefulWidget {
  const SavedScreen({super.key});

  static const routeName = '/saved';
  static Route<void> route() => MaterialPageRoute<void>(
    settings: const RouteSettings(name: routeName),
    builder: (_) => const SavedScreen(),
  );

  @override
  ConsumerState<SavedScreen> createState() => _SavedScreenState();
}

class _SavedScreenState extends ConsumerState<SavedScreen> {
  bool _onlyCheaper = false;
  final _removing = <String>{};

  static bool _cheaper(SavedItem x) => x.inStock && x.dropped;

  Future<void> _remove(SavedItem item) async {
    final t = AppLocalizations.of(context);
    // The app's own container: Undo still works after this page is closed.
    final container = ProviderScope.containerOf(context, listen: false);
    final repo = ref.read(catalogRepositoryProvider);
    final messenger = ScaffoldMessenger.maybeOf(context);
    setState(() => _removing.add(item.listingId));
    try {
      await repo.setSaved(item.listingId, saved: false);
      container.invalidate(savedItemsProvider);
      await container.read(savedItemsProvider.future).then((_) {}, onError: (_) {});
      if (!mounted) return;
      showKToast(
        context,
        t.savedRemoved,
        action: SnackBarAction(
          key: const Key('saved.undo'),
          label: t.savedUndo,
          onPressed: () async {
            try {
              await repo.setSaved(item.listingId, saved: true);
            } catch (e) {
              messenger?.showSnackBar(SnackBar(content: Text(errorText(t, e))));
            }
            container.invalidate(savedItemsProvider);
          },
        ),
      );
    } catch (e) {
      if (mounted) showKToast(context, errorText(t, e));
    } finally {
      if (mounted) setState(() => _removing.remove(item.listingId));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final items = ref.watch(savedItemsProvider);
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
            ...switch (items) {
              AsyncValue(:final value?) when value.isEmpty => [
                KEmptyState(
                  key: const Key('saved.empty'),
                  art: KArt.heart,
                  title: t.acNothingSaved,
                  message: t.acNothingSavedSub,
                  action: KButton(label: t.cartBrowse, onPressed: () => ref.read(shellTabProvider.notifier).show(ShellTab.shop)),
                ),
              ],
              AsyncValue(:final value?) => _list(value),
              AsyncError(:final error) => [ErrorView(error: error, onRetry: () => ref.invalidate(savedItemsProvider))],
              _ => const [KSkeleton(height: 200)],
            },
          ],
        ),
      ),
    );
  }

  List<Widget> _list(List<SavedItem> all) {
    final t = AppLocalizations.of(context);
    final drops = all.where(_cheaper).length;
    final only = _onlyCheaper && drops > 0;
    final shown = only ? all.where(_cheaper).toList() : all;
    return [
      if (drops > 0)
        Padding(
          padding: const EdgeInsetsDirectional.only(bottom: 14),
          child: Wrap(
            spacing: 8,
            children: [
              KChip(
                key: const Key('saved.all'),
                label: '${t.chipAll} (${all.length})',
                selected: !only,
                onTap: () => setState(() => _onlyCheaper = false),
              ),
              KChip(
                key: const Key('saved.cheaper'),
                label: '${t.savedPriceDropped} ($drops)',
                selected: only,
                onTap: () => setState(() => _onlyCheaper = true),
              ),
            ],
          ),
        ),
      LayoutBuilder(
        builder: (context, box) {
          const gap = 14.0;
          final large = MediaQuery.textScalerOf(context).scale(16) / 16 >= 1.6;
          final cols = ((box.maxWidth + gap) / ((large ? 260 : 156) + gap)).floor().clamp(1, 6);
          final w = (box.maxWidth - gap * (cols - 1)) / cols;
          return Column(
            spacing: 16,
            children: [
              for (var i = 0; i < shown.length; i += cols)
                IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: gap,
                    children: [for (final x in shown.skip(i).take(cols)) SizedBox(width: w, child: _card(x, w))],
                  ),
                ),
            ],
          );
        },
      ),
    ];
  }

  Widget _card(SavedItem x, double width) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final title = x.titleFor(Localizations.localeOf(context).languageCode);
    final prices = ref.watch(displayPricesProvider).value;
    final (String note, Color color, FontWeight weight) = !x.inStock
        ? ('${t.productOutOfStock} · ${t.savedEmailWhenBack}', k.bad, FontWeight.w400)
        : _cheaper(x) && prices != null
        ? (
            t.savedCheaperBy(formatMoney(prices.show(Money(x.priceWhenSaved!.minor - x.price!.minor, x.price!.currency)))),
            k.jadeText,
            FontWeight.w700,
          )
        : (t.inStock, k.muted, FontWeight.w400);
    return Stack(
      key: Key('saved.${x.listingId}'),
      children: [
        Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(borderRadius: const BorderRadius.all(Radius.circular(20)), boxShadow: k.raised),
          ),
        ),
        Material(
          color: k.surface,
          borderRadius: const BorderRadius.all(Radius.circular(20)),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: Key('saved.open.${x.listingId}'),
            onTap: () => Navigator.of(context).push(CatalogRoutes.product(x.listingId)),
            child: SizedBox(
              width: width,
              child: Padding(
                padding: const EdgeInsetsDirectional.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: 4,
                  children: [
                    Opacity(
                      opacity: x.inStock ? 1 : .5,
                      child: ClipRRect(
                        borderRadius: const BorderRadius.all(Radius.circular(14)),
                        child: AspectRatio(aspectRatio: 1, child: NetImage(x.imageUrl, decodeWidth: width)),
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: type.body(size: 15, weight: FontWeight.w600, height: 1.4),
                    ),
                    if (x.price != null && prices != null)
                      Text(
                        formatMoney(prices.show(x.price!)),
                        style: type.body(size: 18, weight: FontWeight.w700, color: k.jadeText),
                      ),
                    Text(
                      note,
                      style: type.body(size: 13, weight: weight, color: color),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        PositionedDirectional(
          top: 16,
          end: 16,
          child: IconButton(
            key: Key('saved.remove.${x.listingId}'),
            tooltip: '${t.savedRemoveLabel}: $title',
            constraints: const BoxConstraints.tightFor(width: 48, height: 48),
            style: IconButton.styleFrom(
              backgroundColor: Colors.white,
              disabledBackgroundColor: Colors.white,
              shape: const RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(14))),
            ),
            onPressed: _removing.contains(x.listingId) ? null : () => _remove(x),
            icon: const Icon(Icons.favorite, size: 22, color: Color(0xFFC0261D)),
          ),
        ),
      ],
    );
  }
}
