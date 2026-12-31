// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/ship_errors.dart';
import '../../../core/ship_format.dart';
import '../../../core/ship_links.dart';
import '../../../core/ship_ui.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/ship_localizations.dart';
import '../../quotes/domain/shipment.dart';
import '../domain/storage.dart';
import '../storage_module.dart';
import 'care_job_card.dart';
import 'collect_panel.dart';

/// Kilos as the website prints them: 1.5 kg, 2 kg.
String storedKg(int grams) => '${(grams / 1000).toStringAsFixed(3).replaceFirst(RegExp(r'\.?0+$'), '')} kg';

/// `#storage` and `#collect` of public/ship.html (public/assets/ship-care.js, ship-collect.js): parcels kept in KINAN
/// warehouses, the paid services on them, and collecting several parcels in one box. Pops with the parcel to send.
class StorageScreen extends ConsumerStatefulWidget {
  const StorageScreen({super.key, required this.countries});
  final List<ShipCountry> countries;

  @override
  ConsumerState<StorageScreen> createState() => _StorageScreenState();
}

class _StorageScreenState extends ConsumerState<StorageScreen> with WidgetsBindingObserver {
  final _picked = <String>{};
  final _note = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _note.dispose();
    super.dispose();
  }

  /// Back from Stripe's page in the browser: a payment shows without a tap.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && !_busy) _reload();
  }

  Future<void> _reload() async {
    ref
      ..invalidate(storageProvider)
      ..invalidate(collectProvider);
    try {
      await (ref.read(storageProvider.future), ref.read(collectProvider.future)).wait;
    } catch (_) {
      // Each section shows its own error.
    }
  }

  /// Runs one action, shows the stored state again, then any error. A payment page opens in the browser.
  Future<bool> _act(Future<PayPage> Function(StorageRepository repo) action) async {
    if (_busy) return false;
    final shared = AppLocalizations.of(context);
    final language = ref.read(appLanguageProvider);
    setState(() {
      _busy = true;
      _error = null;
    });
    String? failed;
    try {
      final page = await action(ref.read(storageRepositoryProvider));
      final uri = page == null ? null : Uri.tryParse(page);
      if (uri != null) await ref.read(openExternalProvider)(uri);
    } catch (e) {
      failed = shipErrorText(shared, language, e);
    }
    if (!mounted) return false;
    await _reload();
    if (mounted) {
      setState(() {
        _busy = false;
        _error = failed;
      });
    }
    return failed == null;
  }

  Future<void> _ask(CareService service, List<String> ids, int price) async {
    if (await _act((r) => r.ask(service, ids, priceMinor: price, note: _note.text.trim())) && mounted) {
      setState(_picked.clear);
      _note.clear();
    }
  }

  String _why(ShipLocalizations t, StoredParcel p) => p.canShip
      ? t.stReady
      : switch (p.waiting) {
          'booked' => t.stBooked,
          'service' => t.stService,
          'measure' => t.stMeasure,
          'repack' => t.stRepack,
          _ => t.stSupport,
        };

  Widget _parcel(StoredParcel p, {required bool choose}) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (choose)
          Checkbox(
            key: Key('storage.pick.${p.id}'),
            value: _picked.contains(p.id),
            semanticLabel: p.tracking,
            onChanged: p.free && !_busy ? (on) => setState(() => on! ? _picked.add(p.id) : _picked.remove(p.id)) : null,
          ),
        Expanded(
          child: Padding(
            padding: const EdgeInsetsDirectional.only(top: 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('\u2066${p.tracking}\u2069', style: type.body(weight: FontWeight.w700)),
                Text(
                  [?p.warehouse, if (p.weightG != null) '\u2066${storedKg(p.weightG!)}\u2069'].join(' · '),
                  style: type.body(size: 13, color: context.k.muted),
                ),
                Text(_why(t, p), style: type.body(size: 13)),
              ],
            ),
          ),
        ),
        if (p.canShip)
          Padding(
            padding: const EdgeInsetsDirectional.only(start: AppSpacing.sm),
            child: KButton(
              key: Key('storage.send.${p.id}'),
              label: t.stSend,
              small: true,
              onPressed: _busy ? null : () => Navigator.of(context).pop(p),
            ),
          ),
      ],
    );
  }

  Widget _service(StorageView v, CareService s, int each) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final inspect = s == CareService.inspection;
    final ids = [
      for (final p in v.parcels)
        if (p.free && _picked.contains(p.id)) p.id,
    ];
    final fits = inspect ? ids.length == 1 : ids.length > 1;
    final total = each * ids.length;
    String price(int minor) => minor == 0 ? t.stFree : '\u2066${shipMoney(minor, 'EUR')}\u2069';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: AppSpacing.xs,
      children: [
        Text(inspect ? t.stInspection : t.stCombine, style: type.body(weight: FontWeight.w700)),
        Text(inspect ? t.stInspectionText : t.stCombineText, style: type.body(size: 13)),
        Text('${price(each)} ${t.stPerParcel}', style: type.body(size: 13, color: context.k.muted)),
        KButton(
          key: Key('storage.ask.${s.name}'),
          label: fits ? '${t.stContinue} · ${price(total)}' : (inspect ? t.stChooseOne : t.stChooseMore),
          block: true,
          onPressed: fits && !_busy ? () => _ask(s, ids, total) : null,
        ),
      ],
    );
  }

  Widget _storage(StorageView v) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final offered = v.parcels.isEmpty ? const <MapEntry<CareService, int>>[] : v.prices.entries.toList();
    return KPanel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: AppSpacing.md,
        children: [
          Text(t.stTitle, style: type.h3),
          if (v.repacked) KNextStep(child: Text(t.stRepackAll, style: type.body(size: 13))),
          if (v.parcels.isEmpty)
            Text(
              t.stEmpty,
              key: const Key('storage.empty'),
              style: type.body(size: 14, color: context.k.muted),
            ),
          for (final p in v.parcels) _parcel(p, choose: offered.isNotEmpty),
          for (final MapEntry(:key, :value) in offered) _service(v, key, value),
          if (offered.isNotEmpty)
            KField(
              label: t.stNote,
              child: TextField(
                key: const Key('storage.note'),
                controller: _note,
                maxLength: 300,
                decoration: const InputDecoration(counterText: ''),
              ),
            ),
          if (v.jobs.isNotEmpty) Text(t.stServices, style: type.h3),
          for (final j in v.jobs) CareJobCard(key: ValueKey('${j.id}.${j.revision}.${j.status}'), job: j, busy: _busy, act: _act),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = ShipLocalizations.of(context);
    final language = ref.watch(appLanguageProvider);
    final storage = ref.watch(storageProvider);
    final collect = ref.watch(collectProvider).value;
    final view = storage.value;
    return Scaffold(
      appBar: AppBar(title: Text(t.stShort)),
      body: SafeArea(
        child: view == null
            ? (storage.hasError && !storage.isLoading ? ErrorView(error: storage.error!, onRetry: _reload) : const LoadingView())
            : RefreshIndicator(
                onRefresh: _reload,
                child: SingleChildScrollView(
                  key: const Key('storage.list'),
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsetsDirectional.all(AppSpacing.page),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: AppSpacing.lg,
                    children: [
                      if (_error != null) KErrorText(serverText(_error!, language), key: const Key('storage.error')),
                      _storage(view),
                      if (collect != null)
                        CollectPanel(
                          view: collect,
                          countries: widget.countries,
                          busy: _busy,
                          act: _act,
                          onSend: (boxId) {
                            final box = view.parcels.where((p) => p.id == boxId && p.canShip).firstOrNull;
                            if (box != null) Navigator.of(context).pop(box);
                          },
                        ),
                      const ShipFooter(),
                    ],
                  ),
                ),
              ),
      ),
    );
  }
}
