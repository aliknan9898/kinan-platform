// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'photo_screen.dart';

import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/preferences/app_preferences.dart';
import '../../../core/session/session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_icons.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/shell_tab.dart';
import '../../../l10n/app_localizations.dart';
import '../../assistant/assistant_module.dart';
import '../catalog_module.dart';
import '../domain/product.dart';

/// The website's header (`header.topbar` in public/shop.html, phone layout): brand + Seller Center, dark-mode and cart
/// buttons on the first row, the search pill on the second, then the "Deliver to" bar. Pages opened on top of another
/// get a back button before the brand (iOS swipe back and Android back work as usual).
class StoreTopBar extends ConsumerWidget {
  const StoreTopBar({super.key, this.query = '', this.showSearch = true});

  /// Text shown in the search field (search results page).
  final String query;
  final bool showSearch;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final dark = ref.watch(themeModeProvider) == ThemeMode.dark;
    final count = ref.watch(cartCountProvider);
    // A tab's own page (Cart, Orders, Account) is a root like the website's: no back arrow; pages opened from it have one.
    final route = ModalRoute.of(context);
    final tabRoot = ShellTab.values.any((tab) => tab.route == route?.settings.name);
    final canPop = !tabRoot && (route?.canPop ?? false);
    return Material(
      color: k.surface.withValues(alpha: .92),
      child: DecoratedBox(
        decoration: BoxDecoration(
          border: Border(bottom: BorderSide(color: k.line)),
        ),
        child: SafeArea(
          bottom: false,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.page),
                child: SizedBox(
                  // `.topbar .wrap` on phones: the icon row is as tall as its 38px buttons, the search wraps below.
                  height: 48,
                  child: Row(
                    children: [
                      if (canPop) ...[
                        KIconButton(
                          key: const Key('topbar.back'),
                          icon: KinanIcon.back,
                          size: 38,
                          tooltip: MaterialLocalizations.of(context).backButtonTooltip,
                          onPressed: () => Navigator.of(context).maybePop(),
                        ),
                        const SizedBox(width: 2),
                      ],
                      // The brand gives way (scales down) on narrow phones when the back button is shown.
                      Flexible(
                        child: GestureDetector(
                          onTap: canPop ? () => Navigator.of(context).popUntil((r) => r.isFirst) : null,
                          child: const FittedBox(fit: BoxFit.scaleDown, alignment: AlignmentDirectional.centerStart, child: KBrand()),
                        ),
                      ),
                      const Spacer(),
                      if (route?.settings.name != '/assistant')
                        KIconButton(
                          key: const Key('topbar.assistant'),
                          icon: KinanIcon.assistant,
                          size: 48,
                          tooltip: t.assistantTitle,
                          onPressed: () => Navigator.of(context).push(assistantRoute()),
                        ),
                      KIconButton(
                        key: const Key('topbar.seller'),
                        icon: KinanIcon.seller,
                        size: 38,
                        tooltip: t.sellerCenter,
                        onPressed: () => unawaited(_openSellerCenter(ref)),
                      ),
                      KIconButton(
                        key: const Key('topbar.theme'),
                        icon: dark ? KinanIcon.sun : KinanIcon.moon,
                        size: 38,
                        tooltip: dark ? t.themeLight : t.themeDark,
                        onPressed: () {
                          HapticFeedback.selectionClick();
                          ref.read(themeModeProvider.notifier).toggle();
                        },
                      ),
                      KIconButton(
                        key: const Key('topbar.cart'),
                        icon: KinanIcon.cart,
                        size: 38,
                        badge: count,
                        tooltip: t.navCart,
                        onPressed: () => ref.read(shellTabProvider.notifier).show(ShellTab.cart),
                      ),
                    ],
                  ),
                ),
              ),
              if (showSearch)
                Padding(
                  padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 0, AppSpacing.page, 10),
                  child: StoreSearchField(initial: query),
                ),
              DecoratedBox(
                decoration: BoxDecoration(
                  border: Border(top: BorderSide(color: k.line)),
                ),
                child: const Padding(
                  padding: EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.page),
                  child: SizedBox(
                    height: 36,
                    child: Align(alignment: AlignmentDirectional.centerStart, child: CountryChip()),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// The Seller Center is the sellers' own web app: it opens in the browser, outside the shop app.
  static Future<void> _openSellerCenter(WidgetRef ref) async {
    final uri = ref.read(appConfigProviderForLinks).resolve('/seller');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }
}

/// `form.search`: pill field (1.5px line, radius 99), search icon, clear button, jade "Search" button.
class StoreSearchField extends ConsumerStatefulWidget {
  const StoreSearchField({super.key, this.initial = ''});
  final String initial;

  @override
  ConsumerState<StoreSearchField> createState() => _StoreSearchFieldState();
}

class _StoreSearchFieldState extends ConsumerState<StoreSearchField> {
  late final _text = TextEditingController(text: widget.initial);
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    _focus.addListener(() => setState(() {}));
    _text.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _text.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _go() {
    final q = _text.text.trim();
    _focus.unfocus();
    final nav = Navigator.of(context);
    if (q.isEmpty) {
      nav.popUntil((r) => r.isFirst);
      return;
    }
    ref.read(recentSearchProvider.notifier).add(q);
    final route = CatalogRoutes.search(q);
    if (ModalRoute.of(context)?.settings.name == '/search') {
      nav.pushReplacement(route);
    } else {
      nav.push(route);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final focused = _focus.hasFocus;
    final q = _text.text.trim();
    final recent = ref.watch(recentSearchProvider);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          decoration: BoxDecoration(
            color: k.surface,
            borderRadius: AppRadius.pill,
            border: Border.all(color: focused ? k.jade : k.line, width: 1.5),
            boxShadow: focused ? [BoxShadow(color: k.jadeSoft, spreadRadius: 4)] : null,
          ),
          padding: const EdgeInsetsDirectional.fromSTEB(16, 4, 4, 4),
          child: Row(
            children: [
              KIcon(KinanIcon.search, size: 19, color: focused ? k.jade : k.muted),
              const SizedBox(width: 8),
              Expanded(
                child: TextField(
                  key: const Key('search.field'),
                  controller: _text,
                  focusNode: _focus,
                  textInputAction: TextInputAction.search,
                  onSubmitted: (_) => _go(),
                  style: type.body(size: 15, color: k.ink),
                  decoration: InputDecoration(
                    hintText: t.searchHint,
                    filled: false,
                    isCollapsed: true,
                    border: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                    contentPadding: const EdgeInsetsDirectional.symmetric(vertical: 10),
                  ),
                ),
              ),
              IconButton(
                key: const Key('search.photo'),
                tooltip: t.photoSearch,
                onPressed: () => pickSearchImage(context),
                icon: Icon(Icons.photo_camera_outlined, color: k.muted),
              ),
              if (_text.text.isNotEmpty)
                Padding(
                  padding: const EdgeInsetsDirectional.only(end: 6),
                  child: Semantics(
                    button: true,
                    label: t.clearSearch,
                    child: InkResponse(
                      onTap: () => _text.clear(),
                      child: Container(
                        width: 30,
                        height: 30,
                        decoration: BoxDecoration(color: k.chip, shape: BoxShape.circle),
                        alignment: Alignment.center,
                        child: Text('×', style: TextStyle(fontSize: 16, height: 1, color: k.muted)),
                      ),
                    ),
                  ),
                ),
              Semantics(
                button: true,
                label: t.searchAction,
                excludeSemantics: true,
                child: Material(
                  color: k.jade,
                  shape: const StadiumBorder(),
                  clipBehavior: Clip.antiAlias,
                  child: InkWell(
                    key: const Key('search.go'),
                    onTap: _go,
                    child: SizedBox(
                      height: 38,
                      child: Padding(
                        padding: const EdgeInsetsDirectional.symmetric(horizontal: 12),
                        child: KIcon(KinanIcon.search, size: 18, color: k.jadeInk),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        if (focused && q.isEmpty && recent.isNotEmpty)
          SizedBox(
            height: 52,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                Center(child: Text(t.recentLabel)),
                for (final term in recent)
                  TextButton(
                    onPressed: () {
                      _text.text = term;
                      _go();
                    },
                    child: Text(term),
                  ),
              ],
            ),
          ),
        if (focused && q.length >= 2)
          Consumer(
            builder: (context, ref, _) {
              final shops = ref.watch(shopsProvider(q)).value;
              if (shops == null || shops.isEmpty) return const SizedBox.shrink();
              return SizedBox(
                height: 52,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: [
                    for (final shop in shops.take(6))
                      TextButton(
                        onPressed: () {
                          _focus.unfocus();
                          Navigator.push(context, CatalogRoutes.shop(shop.id));
                        },
                        child: Text(shop.name),
                      ),
                  ],
                ),
              );
            },
          ),
      ],
    );
  }
}

/// `#cchip`: "📍 Deliver to **Country** ⌄" — opens the country selector.
class CountryChip extends ConsumerWidget {
  const CountryChip({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final code = ref.watch(deliveryCountryProvider);
    final countries = ref.watch(storeConfigProvider).value?.countries ?? const <Country>[];
    final name = code == null ? null : (countries.where((c) => c.code == code).firstOrNull?.nameFor(lang) ?? code);
    return Semantics(
      button: true,
      label: name == null ? t.deliveryCountry : '${t.deliverTo} $name. ${t.changeCountry}',
      excludeSemantics: true,
      child: InkWell(
        key: const Key('country.chip'),
        borderRadius: AppRadius.sm,
        onTap: () => showCountrySelector(context),
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(vertical: 4),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              KIcon(KinanIcon.pin, size: 16, color: k.jade),
              const SizedBox(width: 6),
              if (name != null) ...[Text(t.deliverTo, style: type.body(size: 14, color: k.ink2)), const SizedBox(width: 4)],
              Flexible(
                child: Text(
                  name ?? t.deliveryCountry,
                  overflow: TextOverflow.ellipsis,
                  style: type.body(size: 14, weight: FontWeight.w600, color: k.ink),
                ),
              ),
              const SizedBox(width: 4),
              KIcon(KinanIcon.chevronDown, size: 14, color: k.muted),
            ],
          ),
        ),
      ),
    );
  }
}

/// The website's country selector (`countrySelector()`): searchable list grouped by region, the phone's region
/// suggested, nothing saved until "Confirm delivery country". "Use my location" is not offered in the app: it would
/// need the location permission, which the store listings do not declare (owner decision, see the handoff report).
Future<void> showCountrySelector(BuildContext context) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => const _CountrySheet(),
);

class _CountrySheet extends ConsumerStatefulWidget {
  const _CountrySheet();

  @override
  ConsumerState<_CountrySheet> createState() => _CountrySheetState();
}

class _CountrySheetState extends ConsumerState<_CountrySheet> {
  final _q = TextEditingController();
  String? _chosen;
  String? _suggested;

  @override
  void initState() {
    super.initState();
    _q.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _q.dispose();
    super.dispose();
  }

  static String _norm(String s) => s
      .toLowerCase()
      .replaceAll(RegExp('[إأآا]'), 'ا')
      .replaceAll(RegExp('[àáâãäå]'), 'a')
      .replaceAll(RegExp('[èéêë]'), 'e')
      .replaceAll(RegExp('[ìíîï]'), 'i')
      .replaceAll(RegExp('[òóôõö]'), 'o')
      .replaceAll(RegExp('[ùúûü]'), 'u')
      .replaceAll('ç', 'c')
      .replaceAll('ñ', 'n');

  void _confirm(List<Country> all, String lang) {
    final code = _chosen;
    if (code == null) return;
    final t = AppLocalizations.of(context);
    final changed = ref.read(deliveryCountryProvider) != code;
    ref.read(chooseDeliveryCountryProvider)(code);
    final messenger = ScaffoldMessenger.maybeOf(context);
    Navigator.of(context).pop();
    if (changed) {
      final name = all.where((c) => c.code == code).firstOrNull?.nameFor(lang) ?? code;
      messenger?.showSnackBar(SnackBar(content: Text(t.countryChanged(name))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final cfg = ref.watch(storeConfigProvider);
    final all = cfg.value?.countries ?? const <Country>[];
    if (_suggested == null && all.isNotEmpty) {
      final region = WidgetsBinding.instance.platformDispatcher.locale.countryCode?.toUpperCase();
      final saved = ref.read(deliveryCountryProvider);
      _suggested = saved ?? (all.any((c) => c.code == region) ? region : null);
      _chosen ??= _suggested;
    }
    final term = _norm(_q.text.trim());
    bool match(Country c) => term.isEmpty || _norm(c.en).contains(term) || _norm(c.ar).contains(term) || c.code.toLowerCase() == term;
    final sorted = all.where(match).toList()..sort((a, b) => a.nameFor(lang).compareTo(b.nameFor(lang)));
    final groups = <(String, List<Country>)>[
      if (term.isEmpty && _suggested != null) (t.countrySuggested, all.where((c) => c.code == _suggested).toList()),
      for (final (region, label) in [
        ('europe', t.regionEurope),
        ('americas', t.regionAmericas),
        ('oceania', t.regionOceania),
        ('other', t.regionOther),
      ])
        (label, sorted.where((c) => (['europe', 'americas', 'oceania'].contains(c.region) ? c.region : 'other') == region).toList()),
    ].where((g) => g.$2.isNotEmpty).toList();

    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: .9,
      minChildSize: .5,
      maxChildSize: 1,
      builder: (context, scroll) => Column(
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 0, 20, 12),
            child: Column(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(color: k.jadeSoft, shape: BoxShape.circle),
                  alignment: Alignment.center,
                  child: KIcon(KinanIcon.pin, size: 24, color: k.jade),
                ),
                const SizedBox(height: 10),
                Text(t.countryTitle, textAlign: TextAlign.center, style: type.h2),
                const SizedBox(height: 4),
                Text(
                  t.countrySub,
                  textAlign: TextAlign.center,
                  style: type.body(size: 14, color: k.muted),
                ),
                const SizedBox(height: 14),
                TextField(
                  key: const Key('country.search'),
                  controller: _q,
                  textInputAction: TextInputAction.search,
                  decoration: InputDecoration(
                    hintText: t.countrySearch,
                    prefixIcon: Padding(
                      padding: const EdgeInsetsDirectional.all(12),
                      child: KIcon(KinanIcon.search, size: 18, color: k.muted),
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: cfg.isLoading && all.isEmpty
                ? const Center(child: CircularProgressIndicator.adaptive())
                : groups.isEmpty
                ? Center(
                    child: Text(t.countryNoMatch, style: type.body(color: k.muted)),
                  )
                : ListView(
                    controller: scroll,
                    padding: const EdgeInsetsDirectional.symmetric(horizontal: 12),
                    children: [
                      for (final (label, items) in groups) ...[
                        Padding(
                          padding: const EdgeInsetsDirectional.fromSTEB(8, 12, 8, 4),
                          child: Text(
                            label.toUpperCase(),
                            style: type.body(size: 12, weight: FontWeight.w700, color: k.muted),
                          ),
                        ),
                        for (final c in items)
                          _CountryRow(
                            key: Key('country.${c.code}'),
                            country: c,
                            name: c.nameFor(lang),
                            selected: c.code == _chosen,
                            onTap: () => setState(() => _chosen = c.code),
                          ),
                      ],
                    ],
                  ),
          ),
          DecoratedBox(
            decoration: BoxDecoration(
              border: Border(top: BorderSide(color: k.line)),
            ),
            child: Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(20, 12, 20, 12),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  KButton(
                    key: const Key('country.confirm'),
                    label: t.countryConfirm,
                    block: true,
                    onPressed: _chosen == null ? null : () => _confirm(all, lang),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    t.countryFoot,
                    textAlign: TextAlign.center,
                    style: type.body(size: 13, color: k.muted),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CountryRow extends StatelessWidget {
  const _CountryRow({super.key, required this.country, required this.name, required this.selected, required this.onTap});
  final Country country;
  final String name;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    return Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? k.jadeSoft : Colors.transparent,
        borderRadius: AppRadius.md,
        child: InkWell(
          borderRadius: AppRadius.md,
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 12),
            child: Row(
              children: [
                SizedBox(
                  width: 34,
                  child: Text(
                    country.code,
                    style: type.body(size: 12, weight: FontWeight.w700, color: k.muted),
                  ),
                ),
                Expanded(
                  child: Text(
                    name,
                    style: type.body(size: 15, weight: selected ? FontWeight.w600 : FontWeight.w400, color: k.ink),
                  ),
                ),
                if (selected) KIcon(KinanIcon.check, size: 18, color: k.jade),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Site origin for links that open outside the app (Seller Center).
final appConfigProviderForLinks = Provider<Uri>((ref) => ref.watch(catalogOriginProvider));

/// Remember the chosen delivery country on this phone, tell the shop, and keep it on the account when signed in.
final chooseDeliveryCountryProvider = Provider<void Function(String code)>(
  (ref) => (code) {
    ref.read(deliveryCountryProvider.notifier).set(code);
    unawaited(
      ref
          .read(catalogRepositoryProvider)
          .confirmCountry(code, signedIn: ref.read(sessionProvider).isSignedIn)
          .catchError((Object _) {}), // best effort, as on the website
    );
  },
);
