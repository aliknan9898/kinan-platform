// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/reels_errors.dart';
import '../../../core/reels_paths.dart';
import '../../../core/reels_theme.dart';
import '../../../l10n/reels_localizations.dart';
import '../domain/reel.dart';
import '../domain/taste.dart';
import '../feed_module.dart';
import 'reel_view.dart' show DdpMark;

/// The website's sheet: grab line, close button, scrolls when tall, stays clear of the keyboard.
Future<T?> showReelsSheet<T>(BuildContext context, Widget child) => showModalBottomSheet<T>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: false, // drawn below, on the line of the close button
  barrierColor: const Color(0x8C050A08),
  builder: (c) => Padding(
    padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(c).bottom),
    child: SafeArea(
      top: false,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 8, 8, 0),
            child: Row(
              children: [
                const SizedBox(width: 48),
                Expanded(
                  child: Center(
                    child: Container(
                      width: 44,
                      height: 5,
                      decoration: BoxDecoration(color: c.k.line, borderRadius: BorderRadius.circular(3)),
                    ),
                  ),
                ),
                IconButton(
                  key: const Key('sheet.close'),
                  tooltip: ReelsLocalizations.of(c).close,
                  style: IconButton.styleFrom(backgroundColor: c.k.paper, minimumSize: const Size(48, 48)),
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.of(c).pop(),
                ),
              ],
            ),
          ),
          Flexible(
            child: SingleChildScrollView(padding: const EdgeInsetsDirectional.fromSTEB(20, 0, 20, 20), child: child),
          ),
        ],
      ),
    ),
  ),
);

TextStyle _heading(BuildContext c) => KinanType.of(c).display(size: 22);
TextStyle _label(BuildContext c) => KinanType.of(c).body(weight: FontWeight.w700, height: 1.4);
TextStyle _muted(BuildContext c) => KinanType.of(c).body(color: c.k.muted, height: 1.5);
TextStyle _hint(BuildContext c) => KinanType.of(c).body(size: 13, color: c.k.muted, height: 1.5);

// ---------- quick buy ----------

enum QuickBuy { add, buy }

/// Options, quantity, then "Buy now" or "Add to cart". Answers what was chosen.
class QuickBuySheet extends ConsumerStatefulWidget {
  const QuickBuySheet({super.key, required this.product, required this.first, required this.show});
  final ReelProduct product;

  /// The button that opened the sheet is the filled one.
  final QuickBuy first;
  final String Function(ReelSku? sku) show;

  @override
  ConsumerState<QuickBuySheet> createState() => _QuickBuySheetState();
}

class _QuickBuySheetState extends ConsumerState<QuickBuySheet> {
  late final List<String?> _pick = _firstPick();
  int _qty = 1;

  List<String?> _firstPick() {
    final p = widget.product;
    final first = p.skus.where((s) => s.inStock).firstOrNull?.pick;
    return [for (var i = 0; i < p.options.length; i++) first != null && i < first.length ? first[i] : null];
  }

  @override
  Widget build(BuildContext context) {
    final t = ReelsLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final p = widget.product;
    final sku = p.skuFor(_pick);
    final ready = sku != null && sku.inStock;
    final most = (sku?.stock ?? 1).clamp(1, CartLine.maxQty);
    void done(QuickBuy what) => Navigator.of(context).pop((what, sku!, _qty));
    Widget action(QuickBuy what, String key, String label) => Expanded(
      child: KButton(
        key: Key(key),
        label: label,
        block: true,
        variant: what == widget.first ? KButtonVariant.primary : KButtonVariant.ghost,
        onPressed: ready ? () => done(what) : null,
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          spacing: 14,
          children: [
            Container(
              width: 64,
              height: 64,
              clipBehavior: Clip.antiAlias,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: k.line),
              ),
              child: NetImage(sku?.image ?? p.images.firstOrNull, decodeWidth: 64, background: Colors.white),
            ),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 6,
                children: [
                  Text(
                    p.titleIn(ref.watch(appLanguageProvider)),
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: type.body(weight: FontWeight.w600, height: 1.35),
                  ),
                  Text(
                    widget.show(sku),
                    key: const Key('buy.price'),
                    textDirection: TextDirection.ltr,
                    style: type.display(size: 22, weight: FontWeight.w800),
                  ),
                ],
              ),
            ),
          ],
        ),
        for (final (gi, g) in p.options.indexed) ...[
          const SizedBox(height: 18),
          Text(t.choose(g.name), style: _label(context)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final v in g.values)
                _Choice(
                  key: Key('buy.option.$gi.$v'),
                  label: v,
                  selected: _pick[gi] == v,
                  enabled: p.available(gi, v),
                  onTap: () => setState(() {
                    _pick[gi] = v;
                    _qty = 1;
                  }),
                ),
            ],
          ),
        ],
        const SizedBox(height: 18),
        Text(t.quantity, style: _label(context)),
        const SizedBox(height: 8),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: Container(
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(
              border: Border.all(color: k.lineControl),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                IconButton(
                  key: const Key('buy.less'),
                  tooltip: t.less,
                  icon: const Icon(Icons.remove),
                  onPressed: _qty > 1 ? () => setState(() => _qty--) : null,
                ),
                SizedBox(
                  width: 48,
                  child: Text('$_qty', key: const Key('buy.qty'), textAlign: TextAlign.center, style: _label(context)),
                ),
                IconButton(
                  key: const Key('buy.more'),
                  tooltip: t.moreQty,
                  icon: const Icon(Icons.add),
                  onPressed: _qty < most ? () => setState(() => _qty++) : null,
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        if (p.taxesIncluded)
          Container(
            padding: const EdgeInsetsDirectional.all(12),
            decoration: BoxDecoration(color: k.jadeSoft, borderRadius: BorderRadius.circular(14)),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 10,
              children: [
                const DdpMark(),
                Expanded(
                  child: Text(t.ddp, style: type.body(size: 14, color: k.jadeText, height: 1.45)),
                ),
              ],
            ),
          ),
        if (!ready)
          Padding(
            padding: const EdgeInsetsDirectional.only(top: 8),
            child: Text(sku == null ? t.chooseOption : t.soldOut, key: const Key('buy.note'), style: _hint(context)),
          ),
        const SizedBox(height: 14),
        Row(spacing: 8, children: [action(QuickBuy.buy, 'buy.now', t.buyNow), action(QuickBuy.add, 'buy.add', t.addToCart)]),
      ],
    );
  }
}

class _Choice extends StatelessWidget {
  const _Choice({super.key, required this.label, required this.selected, required this.onTap, this.enabled = true});
  final String label;
  final bool selected, enabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return Semantics(
      button: true,
      selected: selected,
      enabled: enabled,
      child: Opacity(
        opacity: enabled ? 1 : .45,
        child: KKey3d(
          edge: enabled ? (selected ? k.jade : k.line) : null,
          radius: BorderRadius.circular(12),
          depth: 2,
          child: Material(
            color: selected ? k.jadeSoft : k.surface,
            clipBehavior: Clip.antiAlias,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(color: selected ? k.jade : k.lineControl, width: selected ? 2 : 1),
            ),
            child: InkWell(
              onTap: enabled ? onTap : null,
              child: Container(
                constraints: const BoxConstraints(minHeight: 48),
                padding: const EdgeInsetsDirectional.symmetric(horizontal: 14, vertical: 10),
                child: Text(
                  label,
                  style: KinanType.of(context)
                      .body(weight: FontWeight.w600, color: selected ? k.jadeText : k.ink, height: 1.4)
                      .copyWith(decoration: enabled ? null : TextDecoration.lineThrough),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ---------- first run: interests ----------

/// Answers true when the choice was saved, false when skipped; null when closed.
class InterestsSheet extends ConsumerStatefulWidget {
  const InterestsSheet({super.key, required this.categories});
  final List<ReelCategory> categories;
  @override
  ConsumerState<InterestsSheet> createState() => _InterestsSheetState();
}

class _InterestsSheetState extends ConsumerState<InterestsSheet> {
  late final Set<String> _chosen = {...?ref.read(viewerProvider).value?.interests};
  bool _busy = false;
  String? _error;

  Future<void> _save() async {
    final shared = AppLocalizations.of(context);
    final nav = Navigator.of(context);
    setState(() => _busy = true);
    try {
      await ref.read(viewerProvider.notifier).setInterests([..._chosen]);
      nav.pop(true);
    } catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = reelsErrorText(shared, ref.read(appLanguageProvider), e);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ReelsLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final language = ref.watch(appLanguageProvider);
    final member = ref.watch(viewerIdProvider) != null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 10,
      children: [
        Text(t.whatLike, style: _heading(context)),
        Text(t.pickThree, style: _muted(context)),
        LayoutBuilder(
          builder: (_, box) {
            final columns = (box.maxWidth / 160).floor().clamp(1, 3);
            final width = (box.maxWidth - 10 * (columns - 1)) / columns;
            return Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                for (final c in widget.categories)
                  Semantics(
                    button: true,
                    selected: _chosen.contains(c.id),
                    child: KKey3d(
                      edge: _chosen.contains(c.id) ? k.jade : k.line,
                      radius: BorderRadius.circular(14),
                      child: Material(
                        color: _chosen.contains(c.id) ? k.jadeSoft : k.surface,
                        clipBehavior: Clip.antiAlias,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                          side: BorderSide(color: _chosen.contains(c.id) ? k.jade : k.lineControl, width: _chosen.contains(c.id) ? 2 : 1),
                        ),
                        child: InkWell(
                          key: Key('interest.${c.id}'),
                          onTap: () => setState(() => _chosen.remove(c.id) || _chosen.add(c.id)),
                          child: Container(
                            width: width,
                            constraints: const BoxConstraints(minHeight: 64),
                            padding: const EdgeInsetsDirectional.symmetric(horizontal: 14, vertical: 12),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(c.nameIn(language), style: type.body(weight: FontWeight.w700, height: 1.35)),
                                Text(t.reelsCount('${c.count}'), style: _hint(context)),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
        Semantics(
          liveRegion: true,
          child: Text(t.selected('${_chosen.length}'), key: const Key('interests.count'), style: _hint(context)),
        ),
        Text(member ? t.choicesOnAccount : t.choicesOnDevice, style: _hint(context)),
        if (_error != null) KErrorText(_error!),
        KButton(key: const Key('interests.save'), label: t.continueLabel, block: true, busy: _busy, onPressed: _save),
        KButton(
          key: const Key('interests.skip'),
          label: t.skip,
          block: true,
          variant: KButtonVariant.ghost,
          onPressed: _busy ? null : () => Navigator.of(context).pop(false),
        ),
      ],
    );
  }
}

// ---------- search ----------

/// Answers the words to search for.
class SearchSheet extends ConsumerStatefulWidget {
  const SearchSheet({super.key, required this.query, required this.categories});
  final String query;
  final List<ReelCategory> categories;
  @override
  ConsumerState<SearchSheet> createState() => _SearchSheetState();
}

class _SearchSheetState extends ConsumerState<SearchSheet> {
  late final _words = TextEditingController(text: widget.query);

  @override
  void dispose() {
    _words.dispose();
    super.dispose();
  }

  void _go([String? text]) => Navigator.of(context).pop((text ?? _words.text).trim());

  @override
  Widget build(BuildContext context) {
    final t = ReelsLocalizations.of(context);
    final language = ref.watch(appLanguageProvider);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        Text(t.searchReels, style: _heading(context)),
        Row(
          spacing: 8,
          children: [
            Expanded(
              child: TextField(
                key: const Key('search.words'),
                controller: _words,
                autofocus: true,
                maxLength: 80,
                textInputAction: TextInputAction.search,
                decoration: InputDecoration(hintText: t.searchHint, counterText: ''),
                onSubmitted: _go,
              ),
            ),
            KButton(key: const Key('search.go'), label: t.search, onPressed: _go),
          ],
        ),
        if (widget.categories.isNotEmpty) ...[
          Text(t.categories, style: _label(context)),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final c in widget.categories.take(12))
                _Choice(key: Key('search.${c.id}'), label: c.nameIn(language), selected: false, onTap: () => _go(c.nameIn(language))),
            ],
          ),
        ],
      ],
    );
  }
}

// ---------- settings ----------

enum SettingsAction { signIn, signOut, deleteAccount, cart, editInterests, reset }

class SettingsSheet extends ConsumerStatefulWidget {
  const SettingsSheet({super.key});
  @override
  ConsumerState<SettingsSheet> createState() => _SettingsSheetState();
}

class _SettingsSheetState extends ConsumerState<SettingsSheet> {
  String? _error;

  Future<void> _personal(bool on) async {
    final shared = AppLocalizations.of(context);
    try {
      await ref.read(viewerProvider.notifier).setPersonalized(on: on);
      ref.read(feedProvider.notifier).restart().ignore();
    } catch (e) {
      if (mounted) setState(() => _error = reelsErrorText(shared, ref.read(appLanguageProvider), e));
    }
  }

  Future<void> _reset() async {
    final t = ReelsLocalizations.of(context);
    final nav = Navigator.of(context);
    final yes = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        content: Text(t.resetHint),
        actions: [
          KButton(label: t.cancel, variant: KButtonVariant.ghost, onPressed: () => Navigator.of(c).pop(false)),
          KButton(key: const Key('reset.yes'), label: t.resetFeed, onPressed: () => Navigator.of(c).pop(true)),
        ],
      ),
    );
    if (yes ?? false) nav.pop(SettingsAction.reset);
  }

  @override
  Widget build(BuildContext context) {
    final t = ReelsLocalizations.of(context);
    final k = context.k;
    final open = ref.read(openSitePageProvider);
    final language = ref.watch(appLanguageProvider);
    final user = ref.watch(sessionProvider).user;
    final viewer = ref.watch(viewerProvider).value ?? const Viewer();
    final (config, rates) = ref.watch(configurationProvider).value ?? (const ReelsConfig(), const ShopRates());
    final country = ref.watch(deliveryCountryProvider);
    final count = (ref.watch(cartProvider).value ?? const []).fold(0, (n, l) => n + l.qty);
    void close(SettingsAction a) => Navigator.of(context).pop(a);
    Widget quiet(String key, String label, VoidCallback onTap) =>
        KButton(key: Key(key), label: label, variant: KButtonVariant.ghost, block: true, onPressed: onTap);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 10,
      children: [
        Text(t.settings, style: _heading(context)),
        Row(
          spacing: 12,
          children: [
            if (user != null) KAvatar(name: user.name.isEmpty ? user.email : user.name, url: user.avatar, size: 44),
            Expanded(
              child: Text(
                user == null ? t.guest : t.signedInAs(user.name.isEmpty ? user.email : user.name),
                key: const Key('settings.who'),
                style: _muted(context),
              ),
            ),
          ],
        ),
        MergeSemantics(
          child: Row(
            spacing: 16,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(t.personalFeed, style: _label(context)),
                    Text(t.personalHint, style: _hint(context)),
                  ],
                ),
              ),
              Switch(
                key: const Key('settings.personal'),
                value: viewer.personalized,
                activeTrackColor: k.jade,
                activeThumbColor: Colors.white,
                onChanged: _personal,
              ),
            ],
          ),
        ),
        const Divider(),
        Text(t.interests, style: _label(context)),
        Text(
          viewer.interests.isEmpty ? '—' : viewer.interests.map((c) => config.nameOf(c, language)).join(' · '),
          key: const Key('settings.interests'),
          style: _muted(context),
        ),
        if (config.live.isNotEmpty) quiet('settings.edit', t.editInterests, () => close(SettingsAction.editInterests)),
        Text(t.resetFeed, style: _label(context)),
        Text(t.resetHint, style: _muted(context)),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: TextButton(
            key: const Key('settings.reset'),
            style: TextButton.styleFrom(foregroundColor: k.bad, padding: EdgeInsets.zero, minimumSize: const Size(48, 48)),
            onPressed: _reset,
            child: KActionLabel(t.resetFeed, style: const TextStyle(fontWeight: FontWeight.w700)),
          ),
        ),
        if (rates.countries.isNotEmpty)
          KField(
            label: t.deliverTo,
            child: DropdownButtonFormField<String>(
              key: const Key('settings.country'),
              initialValue: rates.countries.any((c) => c.$1 == country) ? country : null,
              hint: Text(t.notChosen),
              isExpanded: true,
              items: [
                for (final (code, en, ar) in rates.countries)
                  DropdownMenuItem(
                    value: code,
                    child: Text(language == 'ar' ? ar : en, overflow: TextOverflow.ellipsis),
                  ),
              ],
              onChanged: (v) {
                ref.read(deliveryCountryProvider.notifier).set(v);
                ref.read(feedProvider.notifier).restart().ignore(); // prices and products depend on the country
              },
            ),
          ),
        KField(
          label: t.language,
          child: KSegmented<String>(
            values: const ['en', 'ar'],
            labels: const ['English', 'العربية'],
            selected: language,
            onChanged: (v) => ref.read(appLanguageProvider.notifier).set(v),
          ),
        ),
        KField(
          label: t.theme,
          child: KSegmented<ThemeMode>(
            values: const [ThemeMode.light, ThemeMode.dark],
            labels: [t.light, t.dark],
            selected: ref.watch(themeModeProvider),
            onChanged: (v) => ref.read(themeModeProvider.notifier).set(v),
          ),
        ),
        if (_error != null) KErrorText(_error!),
        Text(t.oneAccount, style: _hint(context)),
        if (user == null) ...[
          KButton(key: const Key('settings.signin'), label: t.signIn, block: true, onPressed: () => close(SettingsAction.signIn)),
          quiet('settings.create', t.createAccount, () => open(SitePages.signUp)),
        ],
        quiet('settings.cart', count == 0 ? t.cart : t.cartCount('$count'), () => close(SettingsAction.cart)),
        quiet('settings.shop', t.openShop, () => open(SitePages.shop)),
        if (user != null) quiet('settings.signout', t.signOut, () => close(SettingsAction.signOut)),
        Wrap(
          alignment: WrapAlignment.center,
          children: [
            for (final (label, path) in [(t.terms, '/terms'), (t.privacy, '/privacy'), (t.legal, '/legal')])
              TextButton(onPressed: () => open(path), child: KActionLabel(label)),
            if (user != null)
              TextButton(
                key: const Key('settings.deleteAccount'),
                onPressed: () => close(SettingsAction.deleteAccount),
                child: KActionLabel(t.deleteAccount),
              ),
          ],
        ),
        Text(t.footer, textAlign: TextAlign.center, style: _hint(context).copyWith(fontSize: 12)),
      ],
    );
  }
}

/// White text on the stage, for the loading and empty pages.
class StageText extends StatelessWidget {
  const StageText(this.text, {super.key, this.heading = false});
  final String text;
  final bool heading;
  @override
  Widget build(BuildContext context) => Text(
    text,
    textAlign: TextAlign.center,
    style: heading
        ? KinanType.of(context).display(size: 24, color: Stage.text)
        : KinanType.of(context).body(color: Stage.textSoft, height: 1.5),
  );
}
