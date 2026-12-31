// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/warehouse_errors.dart';
import '../../../core/warehouse_format.dart';
import '../../../core/warehouse_ui.dart';
import '../../../l10n/warehouse_localizations.dart';
import '../domain/warehouse_models.dart';
import '../operations_module.dart';
import 'inspection_sheet.dart';
import 'scanner_screen.dart';
import 'ship_screen.dart';

String _serviceName(WarehouseLocalizations t, String label) => switch (label) {
  'Combine into one box' => t.combineBox,
  'Photo inspection' => t.photoInspection,
  _ => label,
};

/// "Box 30 × 20 × 10 cm": the size stays, the word is translated.
String _packagingName(WarehouseLocalizations t, String name) =>
    name == 'Other size' ? t.otherSize : name.replaceFirst(RegExp('^Box'), t.box).replaceFirst(RegExp('^Bag'), t.bag);

/// One action at a time on a card: the error of the last one is shown on it, and the overview is read again after it.
mixin _CardActions<W extends ConsumerStatefulWidget> on ConsumerState<W> {
  String? error;
  bool busy = false;

  void fail(String message) => setState(() => error = message);

  Future<void> run(Future<void> Function(WarehouseRepository repo) action) async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await action(ref.read(warehouseRepositoryProvider));
      await ref.read(overviewProvider.notifier).load();
    } catch (e) {
      if (mounted) fail(warehouseErrorText(AppLocalizations.of(context), ref.read(appLanguageProvider), e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  /// The weight of a box, or null with the reason on the card.
  int? boxGrams(TextEditingController c) {
    final grams = int.tryParse(c.text);
    if (grams != null && grams >= ReceiveRequest.minWeight && grams <= ReceiveRequest.maxWeight) return grams;
    fail(WarehouseLocalizations.of(context).weightInvalid);
    return null;
  }
}

Widget _owner(BuildContext context, {required String name, String? kinanId, String? warehouse}) => Wrap(
  spacing: 8,
  crossAxisAlignment: WrapCrossAlignment.center,
  children: [
    Text(name, style: KinanType.of(context).body(weight: FontWeight.w700)),
    if (kinanId != null) Code(kinanId),
    if (warehouse != null) Text(warehouse, style: KinanType.of(context).body(size: 13, color: context.k.muted)),
  ],
);

class _BoxFields extends StatelessWidget {
  const _BoxFields({required this.id, required this.weight, required this.location});
  final String id;
  final TextEditingController weight, location;

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      spacing: 8,
      children: [
        Expanded(
          child: KField(
            label: t.boxWeight,
            child: TextField(
              key: Key('$id.weight'),
              controller: weight,
              textDirection: TextDirection.ltr,
              keyboardType: TextInputType.number,
              inputFormatters: const [WholeNumberFormatter()],
            ),
          ),
        ),
        Expanded(
          child: KField(
            label: t.location,
            child: TextField(
              key: Key('$id.location'),
              controller: location,
              maxLength: 40,
              decoration: const InputDecoration(counterText: ''),
            ),
          ),
        ),
      ],
    );
  }
}

/// Parcels kept for one customer: measure them, combine several into one box, or record that one left.
class StorageCard extends ConsumerStatefulWidget {
  const StorageCard({super.key, required this.customer});
  final StorageCustomer customer;

  @override
  ConsumerState<StorageCard> createState() => _StorageCardState();
}

class _StorageCardState extends ConsumerState<StorageCard> with _CardActions {
  final _chosen = <String>{};
  final _weight = TextEditingController();
  final _location = TextEditingController();

  @override
  void didUpdateWidget(StorageCard old) {
    super.didUpdateWidget(old);
    // A parcel that was booked or left meanwhile can no longer go into the box.
    final free = {
      for (final p in widget.customer.parcels)
        if (p.free) p.id,
    };
    _chosen.retainWhere(free.contains);
  }

  @override
  void dispose() {
    _weight.dispose();
    _location.dispose();
    super.dispose();
  }

  Future<void> _combine() async {
    final t = WarehouseLocalizations.of(context);
    if (_chosen.length < 2) return fail(t.chooseTwo);
    final grams = boxGrams(_weight);
    if (grams == null || !await askConfirm(context, t.combineAsk) || !mounted) return;
    await run((repo) => repo.combineStored([..._chosen], weightG: grams, location: _location.text.trim()));
  }

  Future<void> _measure(StoredParcel p) async {
    final data = ref.read(overviewProvider).data;
    final size = await showDialog<ParcelSize>(
      context: context,
      builder: (_) => MeasureDialog(parcel: p, packaging: data?.packaging ?? const [], required: data?.repackRequired ?? false),
    );
    if (size != null && mounted) await run((repo) => repo.measureStored(p.id, size));
  }

  Future<void> _sent(StoredParcel p) async {
    final sent = await showDialog<({String carrier, String tracking})>(context: context, builder: (_) => const _SentDialog());
    if (sent != null && mounted) await run((repo) => repo.sendStored(p.id, carrier: sent.carrier, tracking: sent.tracking));
  }

  Future<void> _handOver(StoredParcel p) async {
    if (!await askConfirm(context, WarehouseLocalizations.of(context).handedAsk) || !mounted) return;
    await run((repo) => repo.handOverStored(p.id));
  }

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    final c = widget.customer;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 10,
      children: [
        _owner(context, name: c.recipient, kinanId: c.kinanId, warehouse: c.warehouse),
        for (final p in c.parcels) _parcel(p),
        if (c.parcels.length > 1) ...[
          _BoxFields(id: 'storage.${c.id}', weight: _weight, location: _location),
          WhButton(key: Key('storage.${c.id}.combine'), label: t.combineBox, busy: busy, block: true, onPressed: _combine),
        ],
        if (error != null) KErrorText(error!, key: Key('storage.${c.id}.error')),
      ],
    );
  }

  Widget _parcel(StoredParcel p) {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final facts = [
      if (p.weightG != null) '${p.weightG} g',
      ?p.size,
      if (p.packaging != null) _packagingName(t, p.packaging!),
      ?p.location,
    ].join(' · ');
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 8, vertical: 8),
      decoration: BoxDecoration(
        border: Border.all(color: k.line),
        borderRadius: AppRadius.sm,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 8,
        children: [
          Row(
            children: [
              if (widget.customer.parcels.length > 1)
                Checkbox(
                  key: Key('stored.${p.id}.pick'),
                  semanticLabel: p.tracking,
                  value: _chosen.contains(p.id),
                  onChanged: !p.free || busy ? null : (v) => setState(() => v == true ? _chosen.add(p.id) : _chosen.remove(p.id)),
                ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Code(p.tracking, size: 16),
                    if (facts.isNotEmpty) Text(facts, style: type.body(size: 13, color: k.muted)),
                  ],
                ),
              ),
              if (p.combined > 0) KPill('${t.box} · ${p.combined}'),
            ],
          ),
          if (p.booking case final b?)
            _booked(p, b)
          else if (p.serviceRef != null)
            Wrap(
              spacing: 8,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                KPill(_serviceName(t, p.serviceLabel ?? ''), tone: PillTone.warn),
                Code(p.serviceRef!),
              ],
            )
          else
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                WhButton(
                  key: Key('stored.${p.id}.measure'),
                  label: t.measure,
                  ghost: true,
                  icon: Icons.straighten,
                  onPressed: busy ? null : () => _measure(p),
                ),
                WhButton(key: Key('stored.${p.id}.sent'), label: t.markSent, ghost: true, onPressed: busy ? null : () => _sent(p)),
              ],
            ),
        ],
      ),
    );
  }

  /// Booked with Kinan Ship: what to do with it next. No prices here.
  Widget _booked(StoredParcel p, StoredBooking b) {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final next = b.ready
        ? t.shipReady
        : switch (b.status) {
            'pending_payment' => t.shipUnpaid,
            'paid' => t.shipPaid,
            _ => t.shipChecking,
          };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 6,
      children: [
        Wrap(spacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: [const KPill('Kinan Ship'), Code(b.ref)]),
        Text([b.carrier, b.to, b.incoterm, b.tracking].nonNulls.join(' · '), style: type.body(size: 13, color: context.k.muted)),
        Text(next, style: type.body(weight: FontWeight.w600)),
        if (b.ready)
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (b.hasLabel)
                Builder(
                  builder: (c) => WhButton(
                    key: Key('stored.${p.id}.label'),
                    label: t.label,
                    ghost: true,
                    icon: Icons.print_outlined,
                    onPressed: () => showLabel(c, ref, b.tracking!, (repo) => repo.storedLabel(p.id)),
                  ),
                ),
              WhButton(key: Key('stored.${p.id}.handed'), label: t.handed, onPressed: busy ? null : () => _handOver(p)),
            ],
          ),
      ],
    );
  }
}

/// Weight, outer size and Kinan packaging of a stored parcel. A packaging with a fixed size fills the sides in.
class MeasureDialog extends StatefulWidget {
  const MeasureDialog({super.key, required this.parcel, required this.packaging, required this.required});
  final StoredParcel parcel;
  final List<Packaging> packaging;
  final bool required;

  @override
  State<MeasureDialog> createState() => _MeasureDialogState();
}

class _MeasureDialogState extends State<MeasureDialog> {
  late final _weight = TextEditingController(text: widget.parcel.weightG?.toString() ?? '');
  final _length = TextEditingController();
  final _width = TextEditingController();
  final _height = TextEditingController();
  String _packaging = '';
  String? _error;

  @override
  void dispose() {
    for (final c in [_weight, _length, _width, _height]) {
      c.dispose();
    }
    super.dispose();
  }

  void _choose(String key) => setState(() {
    _packaging = key;
    final p = widget.packaging.where((x) => x.key == key).firstOrNull;
    for (final (c, v) in [(_length, p?.lengthCm), (_width, p?.widthCm), (_height, p?.heightCm)]) {
      c.text = v == null ? '' : '$v';
    }
  });

  void _save() {
    final t = WarehouseLocalizations.of(context);
    if (widget.required && _packaging.isEmpty) return setState(() => _error = t.packagingRequired);
    final grams = num.tryParse(_weight.text);
    if (grams == null || grams <= 0 || grams > ReceiveRequest.maxWeight) return setState(() => _error = t.weightInvalid);
    final sides = [
      for (final c in [_length, _width, _height]) num.tryParse(c.text) ?? 0,
    ];
    if (sides.any((s) => s <= 0 || s > ParcelSize.maxSide)) return setState(() => _error = t.sizeInvalid);
    Navigator.of(context).pop(ParcelSize(weightG: grams, lengthCm: sides[0], widthCm: sides[1], heightCm: sides[2], packaging: _packaging));
  }

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    Widget number(String key, String label, TextEditingController c) => KField(
      label: label,
      child: TextField(
        key: Key('measure.$key'),
        controller: c,
        textDirection: TextDirection.ltr,
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        inputFormatters: const [AmountFormatter()],
      ),
    );
    return AlertDialog(
      scrollable: true,
      title: Code(widget.parcel.tracking, size: 18),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: [
          if (widget.packaging.isNotEmpty)
            KField(
              label: widget.required ? t.kinanPackaging : t.kinanPackagingOptional,
              child: DropdownButtonFormField<String>(
                key: const Key('measure.packaging'),
                initialValue: _packaging,
                isExpanded: true,
                items: [
                  DropdownMenuItem(value: '', child: Text(t.choose)),
                  for (final p in widget.packaging)
                    DropdownMenuItem(
                      value: p.key,
                      child: Text(_packagingName(t, p.name), overflow: TextOverflow.ellipsis),
                    ),
                ],
                onChanged: (v) => _choose(v ?? ''),
              ),
            ),
          number('weight', t.weightG, _weight),
          number('length', t.lengthCm, _length),
          number('width', t.widthCm, _width),
          number('height', t.heightCm, _height),
          if (_error != null) KErrorText(_error!, key: const Key('measure.error')),
          WhButton(key: const Key('measure.save'), label: t.saveSize, block: true, onPressed: _save),
          WhButton(label: t.cancel, ghost: true, block: true, onPressed: () => Navigator.of(context).pop()),
        ],
      ),
    );
  }
}

class _SentDialog extends ConsumerStatefulWidget {
  const _SentDialog();
  @override
  ConsumerState<_SentDialog> createState() => _SentDialogState();
}

class _SentDialogState extends ConsumerState<_SentDialog> {
  final _carrier = TextEditingController(text: 'MaltaPost');
  final _tracking = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _carrier.dispose();
    _tracking.dispose();
    super.dispose();
  }

  void _save() {
    final carrier = _carrier.text.trim(), tracking = _tracking.text.trim();
    if (carrier.isEmpty || tracking.isEmpty) return setState(() => _error = WarehouseLocalizations.of(context).trackingRequired);
    Navigator.of(context).pop((carrier: carrier, tracking: tracking));
  }

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    return AlertDialog(
      scrollable: true,
      title: Text(t.markSent),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: [
          KField(
            label: t.carrier,
            child: TextField(key: const Key('sent.carrier'), controller: _carrier, maxLength: 60),
          ),
          KField(
            label: t.trackingNumber,
            child: TrackingField(
              key: const Key('sent.tracking'),
              controller: _tracking,
              onScan: () async {
                final code = await ref.read(scanBarcodeProvider)(context);
                if (mounted && code != null) setState(() => _tracking.text = code);
              },
            ),
          ),
          if (_error != null) KErrorText(_error!),
          WhButton(key: const Key('sent.save'), label: t.markSent, block: true, onPressed: _save),
          WhButton(label: t.cancel, ghost: true, block: true, onPressed: () => Navigator.of(context).pop()),
        ],
      ),
    );
  }
}

/// A paid service on stored parcels.
class ServiceCard extends ConsumerStatefulWidget {
  const ServiceCard({super.key, required this.job});
  final ServiceJob job;

  @override
  ConsumerState<ServiceCard> createState() => _ServiceCardState();
}

class _ServiceCardState extends ConsumerState<ServiceCard> with _CardActions {
  final _weight = TextEditingController();
  final _location = TextEditingController();

  @override
  void dispose() {
    _weight.dispose();
    _location.dispose();
    super.dispose();
  }

  Future<void> _combine() async {
    final grams = boxGrams(_weight);
    if (grams == null || !await askConfirm(context, WarehouseLocalizations.of(context).combineDoneAsk) || !mounted) return;
    await run((repo) => repo.combineService(widget.job.id, weightG: grams, location: _location.text.trim()));
  }

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final j = widget.job;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 10,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 8,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(_serviceName(t, j.serviceLabel), style: type.body(weight: FontWeight.w700)),
                  Code(j.ref),
                ],
              ),
            ),
            Flexible(
              child: switch (j.status) {
                'problem' => KPill(t.customerProblem, tone: PillTone.bad),
                'review' => KPill(t.waitingCustomer, tone: PillTone.ok),
                _ => KPill(t.toDo, tone: PillTone.warn),
              },
            ),
          ],
        ),
        _owner(context, name: j.recipient, kinanId: j.kinanId, warehouse: j.warehouse),
        for (final p in j.parcels)
          Row(
            spacing: 8,
            children: [
              Code(p.tracking),
              Expanded(
                child: Text(
                  [if (p.weightG != null) '${p.weightG} g', ?p.location].join(' · '),
                  style: type.body(size: 13, color: context.k.muted),
                ),
              ),
            ],
          ),
        if (j.note != null) Text('${t.customerNote}: ${j.note}'),
        if (j.problem != null) KErrorText(j.problem!),
        if (j.photos > 0)
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (var n = 0; n < j.photos; n++)
                WhButton(
                  key: Key('service.${j.id}.photo.$n'),
                  label: t.photoN('${n + 1}'),
                  ghost: true,
                  onPressed: () => showDialog<void>(
                    context: context,
                    builder: (_) => _ServicePhoto(jobId: j.id, n: n),
                  ),
                ),
            ],
          ),
        if (j.cancelRequested) KErrorText(t.cancelAsked),
        if (j.takesPhotos)
          WhButton(
            key: Key('service.${j.id}.photos'),
            label: j.photos > 0 ? t.replacePhotos : t.addPhotos,
            icon: Icons.photo_camera_outlined,
            block: true,
            onPressed: () => openServiceInspection(context, j),
          ),
        if (j.canCombine) ...[
          _BoxFields(id: 'service.${j.id}', weight: _weight, location: _location),
          WhButton(key: Key('service.${j.id}.combine'), label: t.combineBox, busy: busy, block: true, onPressed: _combine),
        ],
        if (error != null) KErrorText(error!, key: Key('service.${j.id}.error')),
      ],
    );
  }
}

class _ServicePhoto extends ConsumerStatefulWidget {
  const _ServicePhoto({required this.jobId, required this.n});
  final String jobId;
  final int n;
  @override
  ConsumerState<_ServicePhoto> createState() => _ServicePhotoState();
}

class _ServicePhotoState extends ConsumerState<_ServicePhoto> {
  late final Future<Uint8List> _photo = ref.read(warehouseRepositoryProvider).servicePhoto(widget.jobId, widget.n).then(Uint8List.fromList);

  @override
  Widget build(BuildContext context) => Dialog(
    clipBehavior: Clip.antiAlias,
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 640, maxHeight: 640),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Flexible(
            child: FutureBuilder(
              future: _photo,
              builder: (context, s) => s.hasData
                  ? Image.memory(
                      s.data!,
                      fit: BoxFit.contain,
                      errorBuilder: (_, _, _) => const Padding(padding: EdgeInsets.all(40), child: Icon(Icons.broken_image_outlined)),
                    )
                  : s.hasError
                  ? Padding(
                      padding: const EdgeInsets.all(24),
                      child: KErrorText(warehouseErrorText(AppLocalizations.of(context), ref.read(appLanguageProvider), s.error)),
                    )
                  : const SizedBox(height: 160, child: LoadingView()),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: WhButton(label: WarehouseLocalizations.of(context).close, ghost: true, onPressed: () => Navigator.of(context).pop()),
          ),
        ],
      ),
    ),
  );
}
