// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/warehouse_async.dart';
import '../../l10n/wh_localizations.dart';
import 'scan_input.dart';
import 'warehouse_data.dart';

/// The server's next-step sentences (src/services/warehouse.js `readback`), translated for the Arabic team.
String nextStepText(WhLocalizations t, String next) {
  if (next.startsWith('Store it:')) return t.nextStoreMore;
  return switch (next) {
    'Put it on the unmatched shelf and link it to an order' => t.nextUnmatched,
    'Keep it apart: quality check failed' => t.nextQcFailed,
    'Wait for the buyer to approve inspection photos' => t.nextWaitBuyer,
    'Take inspection photos for the requested items' => t.nextTakePhotos,
    'All parcels are here: pack and ship the order' => t.nextShip,
    _ => next,
  };
}

/// One receive call at a time: a second press, or a scanner that fires twice, waits for the first answer.
mixin _Receiving<T extends ConsumerStatefulWidget> on ConsumerState<T> {
  bool busy = false;
  ReceiveResult? last;

  Future<ReceiveResult?> doReceive({
    required String tracking,
    String? location,
    int? weightG,
    bool qcPass = true,
    String? notes,
    bool update = false,
  }) async {
    if (busy || tracking.trim().isEmpty) return null;
    setState(() => busy = true);
    try {
      final r = await ref
          .read(warehouseRepositoryProvider)
          .receive(tracking: tracking, location: location, weightG: weightG, qcPass: qcPass, notes: notes, update: update);
      ref.invalidate(overviewProvider);
      scanFeedback(ok: !r.duplicate && r.matched);
      if (mounted) setState(() => last = r);
      return r;
    } catch (e) {
      scanFeedback(ok: false);
      if (mounted) showWhError(context, ref, e);
      return null;
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }
}

/// The result of the last scan: matched or not, a repeat scan, and what to do with the parcel next.
class ReceiveResultCard extends StatelessWidget {
  const ReceiveResultCard({super.key, required this.result, this.onUpdate});
  final ReceiveResult result;
  final VoidCallback? onUpdate;

  @override
  Widget build(BuildContext context) {
    final t = WhLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final (String head, PillTone tone) = result.duplicate
        ? (t.alreadyReceived, PillTone.warn)
        : result.parcel.failed
        ? (t.receivedQcFailed, PillTone.bad)
        : result.matched
        ? (t.receivedMatched, PillTone.ok)
        : (t.receivedUnmatched, PillTone.warn);
    return KPanel(
      key: const Key('receive.result'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: Text('\u2066${result.parcel.tracking}\u2069', style: type.h3)),
              KPill(head, tone: tone),
            ],
          ),
          if (result.parcel.item.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(result.parcel.item, style: type.body(size: 13, color: k.muted)),
          ],
          const SizedBox(height: AppSpacing.sm),
          Text(nextStepText(t, result.next), style: type.body(size: 17, weight: FontWeight.w700)),
          if (result.duplicate && onUpdate != null) ...[
            const SizedBox(height: AppSpacing.md),
            KButton(key: const Key('receive.update'), label: t.updateRecord, variant: KButtonVariant.ghost, onPressed: onUpdate),
          ],
        ],
      ),
    );
  }
}

/// Scan tab: point the camera or a hardware scanner at a parcel and it is received at once (quality passed, no
/// shelf). For a shelf, weight or a failed check use the Receive tab.
class ScanScreen extends ConsumerStatefulWidget {
  const ScanScreen({super.key});
  @override
  ConsumerState<ScanScreen> createState() => _ScanScreenState();
}

class _ScanScreenState extends ConsumerState<ScanScreen> with _Receiving {
  final _code = TextEditingController();
  final _focus = FocusNode();
  int _count = 0;

  @override
  void dispose() {
    _code.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<void> _scan(String code) async {
    final r = await doReceive(tracking: code);
    if (r != null && !r.duplicate) setState(() => _count++);
    _code.clear();
    if (mounted) _focus.requestFocus(); // ready for the next parcel
  }

  @override
  Widget build(BuildContext context) {
    final t = WhLocalizations.of(context);
    final type = KinanType.of(context);
    return KPage(
      key: const Key('scan'),
      children: [
        const SizedBox(height: AppSpacing.md),
        Text(t.scanTitle, style: type.h2),
        const SizedBox(height: 4),
        Text(t.scanHelp, style: type.body(size: 13, color: context.k.muted)),
        const SizedBox(height: AppSpacing.lg),
        ScanField(controller: _code, focusNode: _focus, autofocus: true, onSubmitted: _scan),
        const SizedBox(height: AppSpacing.md),
        SizedBox(
          height: 52,
          child: KButton(
            key: const Key('scan.go'),
            label: t.receiveParcel,
            block: true,
            busy: busy,
            onPressed: busy ? null : () => _scan(_code.text),
          ),
        ),
        const SizedBox(height: AppSpacing.lg),
        if (last != null) ReceiveResultCard(result: last!),
        if (_count > 0) ...[
          const SizedBox(height: AppSpacing.md),
          Text(
            t.scannedThisSession(_count),
            key: const Key('scan.count'),
            style: type.body(size: 13, color: context.k.muted),
          ),
        ],
      ],
    );
  }
}

/// Receive tab: the full form (shelf, weight, quality check, note) and the parcels on their way.
class ReceiveScreen extends ConsumerStatefulWidget {
  const ReceiveScreen({super.key});
  @override
  ConsumerState<ReceiveScreen> createState() => _ReceiveScreenState();
}

class _ReceiveScreenState extends ConsumerState<ReceiveScreen> with _Receiving {
  final _code = TextEditingController();
  final _shelf = TextEditingController();
  final _weight = TextEditingController();
  final _notes = TextEditingController();
  bool _pass = true;

  @override
  void dispose() {
    for (final c in [_code, _shelf, _weight, _notes]) {
      c.dispose();
    }
    super.dispose();
  }

  int? get _grams => int.tryParse(_weight.text.trim());

  Future<void> _submit({bool update = false}) async {
    final t = WhLocalizations.of(context);
    if (_code.text.trim().isEmpty) return showWhNote(context, t.enterTracking);
    if (_weight.text.trim().isNotEmpty && (_grams == null || _grams! <= 0 || _grams! > 70000)) return showWhNote(context, t.weightRange);
    if (!_pass && _notes.text.trim().isEmpty) return showWhNote(context, t.describeProblem);
    final r = await doReceive(
      tracking: _code.text,
      location: _shelf.text,
      weightG: _grams,
      qcPass: _pass,
      notes: _notes.text,
      update: update,
    );
    if (r != null && !r.duplicate) {
      _code.clear();
      _weight.clear();
      _notes.clear();
      setState(() => _pass = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = WhLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final overview = ref.watch(overviewProvider);
    return KPage(
      key: const Key('receive'),
      onRefresh: () async => ref.refresh(overviewProvider.future),
      children: [
        const SizedBox(height: AppSpacing.md),
        KPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(t.receiveTitle, style: type.h2),
              const SizedBox(height: AppSpacing.md),
              ScanField(controller: _code, onSubmitted: (_) {}),
              const SizedBox(height: AppSpacing.md),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      key: const Key('receive.shelf'),
                      controller: _shelf,
                      textCapitalization: TextCapitalization.characters,
                      decoration: InputDecoration(labelText: t.shelf, hintText: 'A-01-3'),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: TextField(
                      key: const Key('receive.weight'),
                      controller: _weight,
                      keyboardType: TextInputType.number,
                      decoration: InputDecoration(labelText: t.weightGrams, suffixText: 'g'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),
              KField(
                label: t.qualityCheck,
                child: KSegmented<bool>(
                  key: const Key('receive.qc'),
                  values: const [true, false],
                  labels: [t.qcPass, t.qcFail],
                  selected: _pass,
                  onChanged: (v) => setState(() => _pass = v),
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              TextField(
                key: const Key('receive.notes'),
                controller: _notes,
                maxLines: 2,
                decoration: InputDecoration(labelText: _pass ? t.noteOptional : t.damageNote),
              ),
              const SizedBox(height: AppSpacing.lg),
              SizedBox(
                height: 52,
                child: KButton(
                  key: const Key('receive.submit'),
                  label: t.receiveParcel,
                  block: true,
                  busy: busy,
                  onPressed: busy ? null : _submit,
                ),
              ),
            ],
          ),
        ),
        if (last != null) ...[
          const SizedBox(height: AppSpacing.md),
          ReceiveResultCard(result: last!, onUpdate: busy ? null : () => _submit(update: true)),
        ],
        const SizedBox(height: AppSpacing.xl),
        KSectionHead(t.expectedParcels),
        whAsync(
          overview,
          retry: () => ref.invalidate(overviewProvider),
          data: (o) => o.expected.isEmpty
              ? KEmptyState(title: t.noExpected)
              : Column(
                  children: [
                    for (final p in o.expected)
                      Padding(
                        padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.sm),
                        child: KPanel(
                          key: Key('expected.${p.id}'),
                          onTap: () => setState(() => _code.text = p.tracking),
                          child: Row(
                            children: [
                              Icon(Icons.local_shipping_outlined, color: k.muted),
                              const SizedBox(width: AppSpacing.md),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text('\u2066${p.tracking}\u2069', style: type.body(weight: FontWeight.w600)),
                                    if (p.item.isNotEmpty || p.shop.isNotEmpty)
                                      Text(
                                        [p.item, p.shop].where((x) => x.isNotEmpty).join(' · '),
                                        style: type.body(size: 13, color: k.muted),
                                      ),
                                  ],
                                ),
                              ),
                              Icon(Icons.chevron_right, color: k.muted),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
        ),
      ],
    );
  }
}
