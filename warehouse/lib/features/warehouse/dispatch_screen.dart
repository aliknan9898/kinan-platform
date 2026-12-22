// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/warehouse_async.dart';
import '../../l10n/wh_localizations.dart';
import 'scan_input.dart';
import 'warehouse_data.dart';

/// Dispatch: orders whose parcels are all here go out with a carrier and tracking number (several orders to one
/// address can share a box). Inspection photos are taken here when the buyer asked for them. Buying a courier label
/// spends money, so it stays on the website; the app records a label made there or at the counter.
class DispatchScreen extends ConsumerWidget {
  const DispatchScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = WhLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    return whAsync(
      ref.watch(overviewProvider),
      retry: () => ref.invalidate(overviewProvider),
      data: (o) {
        final ready = o.orders.where((x) => x.canShip).toList();
        final waiting = o.orders.where((x) => !x.canShip).toList();
        final out = o.shipments.where((s) => s.status != 'delivered').toList();
        return KPage(
          key: const Key('dispatch'),
          onRefresh: () async => ref.refresh(overviewProvider.future),
          children: [
            const SizedBox(height: AppSpacing.md),
            KSectionHead(t.readyToShip),
            if (ready.isEmpty) KEmptyState(title: t.nothingReady),
            for (final x in ready) _OrderCard(order: x, all: o.orders),
            const SizedBox(height: AppSpacing.lg),
            KSectionHead(t.collecting),
            if (waiting.isEmpty) KEmptyState(title: t.nothingCollecting),
            for (final x in waiting) _OrderCard(order: x, all: o.orders),
            const SizedBox(height: AppSpacing.lg),
            KSectionHead(t.onTheWay),
            if (out.isEmpty) KEmptyState(title: t.noShipments),
            for (final s in out)
              Padding(
                padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.sm),
                child: KPanel(
                  key: Key('shipment.${s.id}'),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${s.carrier} · \u2066${s.tracking}\u2069', style: type.body(weight: FontWeight.w600)),
                            Text(s.destination, style: type.body(size: 13, color: k.muted)),
                          ],
                        ),
                      ),
                      if (s.orderId.isNotEmpty)
                        KButton(
                          key: Key('shipment.${s.id}.delivered'),
                          label: t.markDelivered,
                          small: true,
                          variant: KButtonVariant.ghost,
                          onPressed: () async {
                            final ok = await _confirm(context, t.markDeliveredTitle, t.markDeliveredBody, t.markDelivered);
                            if (!ok || !context.mounted) return;
                            try {
                              await ref.read(warehouseRepositoryProvider).delivered(s.orderId);
                              ref.invalidate(overviewProvider);
                              if (context.mounted) showWhNote(context, t.deliveredDone);
                            } catch (e) {
                              if (context.mounted) showWhError(context, ref, e);
                            }
                          },
                        ),
                    ],
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

Future<bool> _confirm(BuildContext context, String title, String body, String action) async =>
    await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(title),
        content: Text(body),
        actions: [
          TextButton(onPressed: () => Navigator.of(c).pop(false), child: Text(MaterialLocalizations.of(c).cancelButtonLabel)),
          FilledButton(key: const Key('confirm.ok'), onPressed: () => Navigator.of(c).pop(true), child: Text(action)),
        ],
      ),
    ) ==
    true;

class _OrderCard extends ConsumerWidget {
  const _OrderCard({required this.order, required this.all});
  final WhOrder order;
  final List<WhOrder> all;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = WhLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final photosNeeded = order.qcRequested && order.status == 'ready_to_ship' && order.qcPhotos == 0;
    return Padding(
      padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.sm),
      child: KPanel(
        key: Key('order.${order.id}'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text('\u2066${order.ref}\u2069 · ${order.recipient}', style: type.body(weight: FontWeight.w700)),
                ),
                KPill(t.parcelsOf(order.parcelsReceived, order.parcelsTotal), tone: order.canShip ? PillTone.ok : PillTone.neutral),
              ],
            ),
            Text(order.destination, style: type.body(size: 13, color: k.muted)),
            if (order.qcRequested) ...[
              const SizedBox(height: 4),
              Text(order.qcPhotos > 0 ? t.photosSent(order.qcPhotos) : t.photosRequested, style: type.body(size: 13)),
            ],
            if (order.canShip || photosNeeded) ...[
              const SizedBox(height: AppSpacing.sm),
              Wrap(
                spacing: AppSpacing.sm,
                runSpacing: AppSpacing.sm,
                children: [
                  if (photosNeeded)
                    KButton(
                      key: Key('order.${order.id}.photos'),
                      label: t.takePhotos,
                      small: true,
                      variant: KButtonVariant.ghost,
                      onPressed: () => _photos(context, ref),
                    ),
                  if (order.canShip)
                    KButton(
                      key: Key('order.${order.id}.ship'),
                      label: t.shipOrder,
                      small: true,
                      onPressed: () => showModalBottomSheet<void>(
                        context: context,
                        isScrollControlled: true,
                        showDragHandle: true,
                        builder: (_) => _ShipSheet(order: order, others: all.where((x) => order.combineWith.contains(x.id)).toList()),
                      ),
                    ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  /// Up to 8 photos, each resized on the phone to stay under the server's 500 KB limit.
  Future<void> _photos(BuildContext context, WidgetRef ref) async {
    final t = WhLocalizations.of(context);
    final picker = ImagePicker();
    final shots = <XFile>[];
    try {
      final one = await picker.pickImage(source: ImageSource.camera, maxWidth: 1280, maxHeight: 1280, imageQuality: 70);
      if (one != null) shots.add(one);
    } catch (_) {
      if (context.mounted) showWhNote(context, t.cameraDenied);
      return;
    }
    if (shots.isEmpty) return;
    final urls = <String>[];
    for (final f in shots.take(8)) {
      urls.add('data:image/jpeg;base64,${base64Encode(await f.readAsBytes())}');
    }
    try {
      await ref.read(warehouseRepositoryProvider).qcPhotos(order.id, urls);
      ref.invalidate(overviewProvider);
      if (context.mounted) showWhNote(context, t.photosSent(urls.length));
    } catch (e) {
      if (context.mounted) showWhError(context, ref, e);
    }
  }
}

class _ShipSheet extends ConsumerStatefulWidget {
  const _ShipSheet({required this.order, required this.others});
  final WhOrder order;
  final List<WhOrder> others;
  @override
  ConsumerState<_ShipSheet> createState() => _ShipSheetState();
}

class _ShipSheetState extends ConsumerState<_ShipSheet> {
  final _carrier = TextEditingController();
  final _tracking = TextEditingController();
  final _weight = TextEditingController();
  final _with = <String>{};
  bool _busy = false;

  @override
  void dispose() {
    for (final c in [_carrier, _tracking, _weight]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    final t = WhLocalizations.of(context);
    if (_busy) return;
    if (_carrier.text.trim().isEmpty || _tracking.text.trim().isEmpty) return showWhNote(context, t.carrierAndTracking);
    final grams = int.tryParse(_weight.text.trim());
    if (_weight.text.trim().isNotEmpty && (grams == null || grams <= 0 || grams > 70000)) return showWhNote(context, t.weightRange);
    setState(() => _busy = true);
    try {
      await ref
          .read(warehouseRepositoryProvider)
          .ship(widget.order.id, carrier: _carrier.text, tracking: _tracking.text, weightG: grams, withOrders: _with.toList());
      ref.invalidate(overviewProvider);
      scanFeedback(ok: true);
      if (mounted) {
        Navigator.of(context).pop();
        showWhNote(context, t.shippedDone);
      }
    } catch (e) {
      scanFeedback(ok: false);
      if (mounted) showWhError(context, ref, e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = WhLocalizations.of(context);
    final type = KinanType.of(context);
    return Padding(
      padding: EdgeInsetsDirectional.only(
        start: AppSpacing.lg,
        end: AppSpacing.lg,
        bottom: MediaQuery.viewInsetsOf(context).bottom + AppSpacing.lg,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('${t.shipOrder} \u2066${widget.order.ref}\u2069', style: type.h2),
            const SizedBox(height: AppSpacing.md),
            TextField(
              key: const Key('ship.carrier'),
              controller: _carrier,
              decoration: InputDecoration(labelText: t.carrier, hintText: 'DHL, UPS, Royal Mail…'),
            ),
            const SizedBox(height: AppSpacing.md),
            ScanField(controller: _tracking, onSubmitted: (_) {}),
            const SizedBox(height: AppSpacing.md),
            TextField(
              key: const Key('ship.weight'),
              controller: _weight,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(labelText: t.weightGrams, suffixText: 'g'),
            ),
            if (widget.others.isNotEmpty) ...[
              const SizedBox(height: AppSpacing.md),
              Text(t.sameBox, style: type.h3),
              for (final o in widget.others)
                CheckboxListTile(
                  key: Key('ship.with.${o.id}'),
                  value: _with.contains(o.id),
                  title: Text('\u2066${o.ref}\u2069 · ${o.recipient}'),
                  onChanged: (v) => setState(() => v == true ? _with.add(o.id) : _with.remove(o.id)),
                ),
            ],
            const SizedBox(height: AppSpacing.lg),
            SizedBox(
              height: 52,
              child: KButton(
                key: const Key('ship.submit'),
                label: t.confirmShipped,
                block: true,
                busy: _busy,
                onPressed: _busy ? null : _submit,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
