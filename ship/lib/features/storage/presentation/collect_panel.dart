// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/ship_format.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/ship_localizations.dart';
import '../../quotes/domain/shipment.dart';
import '../domain/storage.dart';
import 'care_job_card.dart' show StorageAct, confirmStorage;
import 'storage_screen.dart' show storedKg;

/// `#collect`: wait for parcels from several shops in one warehouse, then send them in one box.
class CollectPanel extends ConsumerStatefulWidget {
  const CollectPanel({super.key, required this.view, required this.countries, required this.busy, required this.act, required this.onSend});
  final CollectView view;
  final List<ShipCountry> countries;
  final bool busy;
  final StorageAct act;

  /// The box is ready: compare prices for it.
  final ValueChanged<String> onSend;

  @override
  ConsumerState<CollectPanel> createState() => _CollectPanelState();
}

class _CollectPanelState extends ConsumerState<CollectPanel> {
  final _expected = TextEditingController();
  late final _wait = TextEditingController(text: '${widget.view.waitDays}');
  String? _warehouse;
  String? _country;

  @override
  void dispose() {
    _expected.dispose();
    _wait.dispose();
    super.dispose();
  }

  List<CollectWarehouse> get _free {
    final used = {
      for (final p in widget.view.plans)
        if (p.open) p.warehouse,
    };
    return [
      for (final w in widget.view.warehouses)
        if (!used.contains(w.name)) w,
    ];
  }

  String _countryName(String code, String language) => widget.countries.where((c) => c.code == code).firstOrNull?.name(language) ?? code;

  Widget _plan(CollectPlan p) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final language = ref.watch(appLanguageProvider);
    final day = DateFormat.MMMEd(language);
    final small = type.body(size: 13);
    final muted = type.body(size: 13, color: context.k.muted);
    final free = !widget.busy;
    final a = p.advice;
    final why = switch (p.reason) {
      'complete' => t.coComplete,
      'waited' => t.coWaited,
      'storage' => t.coStorage,
      'full' => t.coFull,
      _ => null,
    };
    final here = p.expected != null && p.status == 'collecting' ? '${p.arrived} / ${p.expected}' : '${p.arrived}';
    return Container(
      key: Key('collect.plan.${p.id}'),
      padding: const EdgeInsetsDirectional.all(AppSpacing.md),
      decoration: BoxDecoration(
        borderRadius: AppRadius.md,
        border: Border.all(color: context.k.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: AppSpacing.sm,
        children: [
          Text('${p.warehouse} · ${t.to} ${_countryName(p.toCountry, language)}', style: type.body(weight: FontWeight.w700)),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: KPill(serverText(p.statusLabel, language), tone: p.status == 'delivered' ? PillTone.ok : PillTone.neutral),
          ),
          Text(
            [
              '${t.coHere} \u2066$here\u2069',
              if (p.coming > 0) '${t.coComing} \u2066${p.coming}\u2069',
              if (p.weightG != null) '\u2066${storedKg(p.weightG!)}\u2069',
            ].join(' · '),
            style: small,
          ),
          if (p.status == 'ready' && why != null) Text(why, style: small),
          if (p.freeUntil != null && p.freeUntil!.isAfter(DateTime.now()))
            Text('${t.coFreeUntil} ${day.format(p.freeUntil!.toLocal())}', style: muted),
          if (a != null)
            KNextStep(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${t.coBest} ${serverText(a.carrier, language)} · ${serverText(a.service, language)} · \u2066${shipMoney(a.togetherMinor, 'EUR')}\u2069',
                    style: small,
                  ),
                  if ((a.savingMinor ?? 0) > 0) Text('${t.coSave} \u2066${shipMoney(a.savingMinor!, 'EUR')}\u2069', style: small),
                  if (a.departsOn != null) Text('${t.coLeaves} ${day.format(a.departsOn!)}', style: muted),
                  Text(t.coEstimate, style: muted),
                ],
              ),
            ),
          if (p.status == 'ready' && p.combineMinor != null)
            KButton(
              key: Key('collect.pack.${p.id}'),
              label: '${t.coPack} · ${p.combineMinor == 0 ? t.stFree : '\u2066${shipMoney(p.combineMinor!, 'EUR')}\u2069'}',
              block: true,
              onPressed: free ? () => widget.act((r) => r.packTogether(p.id, priceMinor: p.combineMinor!)) : null,
            ),
          if (p.status == 'boxed' && p.boxId != null)
            KButton(key: Key('collect.send.${p.id}'), label: t.coLine, block: true, onPressed: free ? () => widget.onSend(p.boxId!) : null),
          if (p.open)
            KButton(
              key: Key('collect.stop.${p.id}'),
              label: t.coStop,
              variant: KButtonVariant.ghost,
              small: true,
              onPressed: free
                  ? () async {
                      if (await confirmStorage(context, question: t.coStopAsk, yes: t.coStop)) {
                        await widget.act((r) async {
                          await r.stopCollecting(p.id);
                          return null;
                        });
                      }
                    }
                  : null,
            ),
        ],
      ),
    );
  }

  Widget _number(String key, String label, TextEditingController c) => KField(
    label: label,
    child: TextField(
      key: Key(key),
      controller: c,
      keyboardType: TextInputType.number,
      textDirection: TextDirection.ltr,
      maxLength: 2,
      decoration: const InputDecoration(counterText: ''),
    ),
  );

  Widget _choose(String key, String label, String? value, List<(String, String)> items, ValueChanged<String?> onChanged) => KField(
    label: label,
    child: DropdownButtonFormField<String>(
      key: Key(key),
      initialValue: value,
      isExpanded: true,
      items: [
        for (final (v, name) in items)
          DropdownMenuItem(
            value: v,
            child: Text(name, overflow: TextOverflow.ellipsis),
          ),
      ],
      onChanged: onChanged,
    ),
  );

  @override
  Widget build(BuildContext context) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final language = ref.watch(appLanguageProvider);
    final v = widget.view;
    final free = _free;
    if (v.plans.isEmpty && free.isEmpty) return const SizedBox.shrink();
    final warehouse = free.any((w) => w.key == _warehouse) ? _warehouse : free.firstOrNull?.key;
    final countries = [for (final c in widget.countries) (c.code, c.name(language))]..sort((a, b) => a.$2.compareTo(b.$2));
    return KPanel(
      child: Column(
        key: const Key('collect.panel'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: AppSpacing.md,
        children: [
          Text(t.coTitle, style: type.h3),
          Text(t.coIntro, style: type.body(size: 13)),
          for (final p in v.plans) _plan(p),
          if (free.isNotEmpty) ...[
            _choose('collect.warehouse', t.stWarehouse, warehouse, [
              for (final w in free) (w.key, w.name),
            ], (x) => setState(() => _warehouse = x)),
            _choose('collect.country', t.coDeliverTo, _country, countries, (x) => setState(() => _country = x)),
            _number('collect.expected', t.coHowMany, _expected),
            _number('collect.wait', t.coLongest, _wait),
            KButton(
              key: const Key('collect.start'),
              label: t.coStart,
              block: true,
              onPressed: widget.busy || _country == null || warehouse == null
                  ? null
                  : () => widget.act((r) async {
                      await r.startCollecting(
                        warehouseKey: warehouse,
                        toCountry: _country!,
                        expected: _expected.text.trim(),
                        waitDays: _wait.text.trim(),
                      );
                      return null;
                    }),
            ),
          ],
        ],
      ),
    );
  }
}
