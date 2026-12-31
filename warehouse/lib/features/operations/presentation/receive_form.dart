// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/warehouse_errors.dart';
import '../../../core/warehouse_format.dart';
import '../../../core/warehouse_ui.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/warehouse_localizations.dart';
import '../domain/warehouse_models.dart';
import '../operations_module.dart';
import 'inspection_sheet.dart';
import 'scanner_screen.dart';

/// "Receive parcel": scan or type, read back what it is and what to do with it next.
class ReceiveForm extends ConsumerStatefulWidget {
  const ReceiveForm({super.key});

  @override
  ConsumerState<ReceiveForm> createState() => _ReceiveFormState();
}

class _ReceiveFormState extends ConsumerState<ReceiveForm> {
  final _tracking = TextEditingController();
  final _kinanId = TextEditingController();
  final _location = TextEditingController();
  final _weight = TextEditingController();
  final _trackingFocus = FocusNode();
  final _locationFocus = FocusNode();
  final _weightFocus = FocusNode();
  bool _passed = true;
  bool _busy = false;
  String? _error;
  ReceiveResult? _result;

  @override
  void dispose() {
    for (final c in [_tracking, _kinanId, _location, _weight]) {
      c.dispose();
    }
    for (final f in [_trackingFocus, _locationFocus, _weightFocus]) {
      f.dispose();
    }
    super.dispose();
  }

  void _reset() {
    for (final c in [_tracking, _kinanId, _location, _weight]) {
      c.clear();
    }
    _passed = true;
    _trackingFocus.requestFocus();
  }

  /// The warehouses a parcel can be received in: only those with an address.
  List<WarehouseAddress> _warehouses() => [
    for (final w in ref.read(addressesProvider).value ?? const <WarehouseAddress>[])
      if (!w.pending) w,
  ];

  Future<void> _scan() async {
    final code = await ref.read(scanBarcodeProvider)(context);
    if (!mounted || code == null) return;
    setState(() => _tracking.text = code);
    _locationFocus.requestFocus();
  }

  Future<void> _submit({bool update = false}) async {
    if (_busy) return;
    final t = WarehouseLocalizations.of(context);
    final shared = AppLocalizations.of(context);
    final grams = _weight.text.isEmpty ? null : int.tryParse(_weight.text);
    if (_tracking.text.trim().isEmpty) {
      setState(() => _error = t.trackingRequired);
      return _trackingFocus.requestFocus();
    }
    if (_weight.text.isNotEmpty && (grams == null || grams < ReceiveRequest.minWeight || grams > ReceiveRequest.maxWeight)) {
      setState(() => _error = t.weightInvalid);
      return _weightFocus.requestFocus();
    }
    if (grams != null && grams < ReceiveRequest.smallWeight && !await askConfirm(context, t.weightSmall('$grams'))) return;
    if (!mounted || _busy) return;
    setState(() => _busy = true);
    try {
      final result = await ref
          .read(warehouseRepositoryProvider)
          .receive(
            ReceiveRequest(
              tracking: _tracking.text.trim(),
              kinanId: _kinanId.text.trim(),
              location: _location.text.trim(),
              warehouse: _warehouses().any((w) => w.key == ref.read(chosenWarehouseProvider)) ? ref.read(chosenWarehouseProvider) : '',
              weightG: grams,
              passed: _passed,
            ),
            update: update,
          );
      if (!mounted) return;
      setState(() {
        _error = null;
        _result = result;
        if (!result.duplicate) _reset();
      });
      if (!result.duplicate) await ref.read(overviewProvider.notifier).load();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _result = null;
        _error = warehouseErrorText(shared, ref.read(appLanguageProvider), e);
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final tracking = KField(
      label: t.trackingNumber,
      child: TrackingField(
        controller: _tracking,
        focusNode: _trackingFocus,
        large: true,
        hint: t.trackingHint,
        onScan: _scan,
        onSubmitted: (_) => _submit(), // hardware scanners end with Enter
      ),
    );
    ref.watch(addressesProvider);
    final warehouses = _warehouses();
    final chosen = ref.watch(chosenWarehouseProvider);
    final fields = <Widget>[
      KField(
        label: t.kinanId,
        child: TextField(
          key: const Key('receive.kinanId'),
          controller: _kinanId,
          textDirection: TextDirection.ltr,
          textCapitalization: TextCapitalization.characters,
          autocorrect: false,
          maxLength: 16,
          decoration: const InputDecoration(hintText: 'KN…', counterText: ''),
          textInputAction: TextInputAction.next,
        ),
      ),
      KField(
        label: t.location,
        child: TextField(
          key: const Key('receive.location'),
          controller: _location,
          focusNode: _locationFocus,
          decoration: const InputDecoration(hintText: 'A-01'),
          textInputAction: TextInputAction.next,
        ),
      ),
      KField(
        label: t.weightG,
        child: TextField(
          key: const Key('receive.weight'),
          controller: _weight,
          focusNode: _weightFocus,
          textDirection: TextDirection.ltr,
          keyboardType: TextInputType.number,
          inputFormatters: const [WholeNumberFormatter()],
          decoration: const InputDecoration(suffixText: 'g'),
          onSubmitted: (_) => _submit(),
        ),
      ),
      KField(
        label: t.qualityCheck,
        child: DropdownButtonFormField<bool>(
          key: ValueKey('receive.qc.$_passed'),
          initialValue: _passed,
          isExpanded: true,
          items: [
            DropdownMenuItem(value: true, child: Text(t.qcPassed)),
            DropdownMenuItem(value: false, child: Text(t.qcFailed)),
          ],
          onChanged: (v) => setState(() => _passed = v ?? true),
        ),
      ),
    ];
    final button = WhButton(key: const Key('receive.submit'), label: t.receive, busy: _busy, block: true, onPressed: _submit);
    return Container(
      decoration: BoxDecoration(
        color: k.surface,
        borderRadius: AppRadius.md,
        border: Border.all(color: k.line),
        boxShadow: k.raised,
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ColoredBox(color: k.jade, child: const SizedBox(height: 4)),
          Padding(
            padding: const EdgeInsetsDirectional.all(16),
            child: LayoutBuilder(
              builder: (context, box) => Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: 12,
                children: [
                  Text(t.receiveParcel, style: type.h2),
                  if (box.maxWidth >= 860)
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      spacing: 8,
                      children: [
                        Expanded(flex: 2, child: tracking),
                        for (final f in fields) Expanded(child: f),
                        SizedBox(width: 140, child: button),
                      ],
                    )
                  else ...[
                    tracking,
                    for (var i = 0; i < fields.length; i += 2)
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        spacing: 8,
                        children: [
                          Expanded(child: fields[i]),
                          Expanded(child: fields[i + 1]),
                        ],
                      ),
                    button,
                  ],
                  if (warehouses.isNotEmpty)
                    KField(
                      key: const Key('receive.warehouse'),
                      label: t.warehouse,
                      child: DropdownButtonFormField<String>(
                        key: ValueKey('receive.warehouse.$chosen.${warehouses.length}'),
                        initialValue: warehouses.any((w) => w.key == chosen) ? chosen : '',
                        isExpanded: true,
                        items: [
                          DropdownMenuItem(value: '', child: Text(t.notSet)),
                          for (final w in warehouses)
                            DropdownMenuItem(
                              value: w.key,
                              child: Text(w.name, overflow: TextOverflow.ellipsis),
                            ),
                        ],
                        onChanged: (v) => ref.read(chosenWarehouseProvider.notifier).choose(v ?? ''),
                      ),
                    ),
                  if (_error != null) _ResultBox(key: const Key('receive.error'), tone: PillTone.bad, children: [Text(_error!)]),
                  if (_result case final r?) _readback(r),
                  Container(
                    padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(color: k.warn.withValues(alpha: .12), borderRadius: AppRadius.sm),
                    child: Text(t.receiveNote, style: type.body(size: 13)),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _readback(ReceiveResult r) {
    final t = WarehouseLocalizations.of(context);
    final muted = KinanType.of(context).body(size: 13, color: context.k.muted);
    final language = ref.watch(appLanguageProvider);
    final failed = r.status == 'qc_failed';
    final heading = r.duplicate
        ? t.alreadyReceived
        : !r.matched && r.forCustomer && !failed
        ? t.customerParcel
        : !r.matched
        ? t.unknownParcel
        : failed
        ? t.recordedQcFail
        : r.updated
        ? t.updated
        : t.received;
    final tone = r.duplicate
        ? PillTone.warn
        : failed
        ? PillTone.bad
        : r.matched || r.forCustomer
        ? PillTone.ok
        : PillTone.warn;
    final order = ref.watch(overviewProvider).data?.orders.where((o) => o.id == r.inspectionOrderId).firstOrNull;
    final where = [
      r.orderRef == null ? t.noOrderLinked : t.orderParcels(r.orderRef!, r.parcelsReceived, r.parcelsTotal),
      ?r.warehouse,
      if (r.location != null) t.locationIs(r.location!),
      if (r.weightG != null) '${r.weightG} g',
    ].join(' · ');
    return _ResultBox(
      key: const Key('receive.result'),
      tone: tone,
      children: [
        Text(heading),
        Code(r.tracking, size: 16),
        if (r.duplicate) Text(shortDateTime(r.receivedAt), style: muted),
        if (r.forCustomer) Text('${t.customer}: ${r.customerName ?? ''} · ${r.customerKinanId}'),
        if (r.item != null) Text(r.shop == null ? r.item! : '${r.item} · ${r.shop}'),
        Text(where, style: muted),
        if (r.next != null) Text('${t.next}: ${serverText(r.next!, language)}', key: const Key('receive.next')),
        if (r.duplicate) ...[
          WhButton(
            key: const Key('receive.update'),
            label: t.updateParcel,
            busy: _busy,
            block: true,
            onPressed: () => _submit(update: true),
          ),
          WhButton(
            key: const Key('receive.keep'),
            label: t.keepFirst,
            ghost: true,
            block: true,
            onPressed: () => setState(() {
              _result = null;
              _reset();
            }),
          ),
        ],
        if (order != null && !r.duplicate && order.qcReview != 'approved' && order.qcReview != 'pending')
          WhButton(
            key: const Key('receive.photos'),
            label: t.addPhotos,
            ghost: true,
            block: true,
            icon: Icons.photo_camera_outlined,
            onPressed: () => openInspection(context, order),
          ),
      ],
    );
  }
}

/// `.result`: a tinted box with a thick bar at the start, announced by screen readers.
class _ResultBox extends StatelessWidget {
  const _ResultBox({super.key, required this.tone, required this.children});
  final PillTone tone;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final color = switch (tone) {
      PillTone.ok => k.ok,
      PillTone.bad => k.bad,
      _ => k.warn,
    };
    return Semantics(
      liveRegion: true,
      container: true,
      child: Container(
        padding: const EdgeInsetsDirectional.symmetric(horizontal: 16, vertical: 14),
        decoration: BoxDecoration(
          color: color.withValues(alpha: .12),
          border: BorderDirectional(start: BorderSide(color: color, width: 6)),
        ),
        child: DefaultTextStyle.merge(
          style: KinanType.of(context).body(size: 16, weight: FontWeight.w600, color: k.ink, height: 1.4),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 6, children: children),
        ),
      ),
    );
  }
}
