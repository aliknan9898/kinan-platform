// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_device/browser_sign_in.dart' show openExternalProvider;
import 'package:material_ui/material_ui.dart';

import '../../../core/warehouse_errors.dart';
import '../../../core/warehouse_format.dart';
import '../../../core/warehouse_ui.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/warehouse_localizations.dart';
import '../domain/warehouse_models.dart';
import '../operations_module.dart';
import 'duty_field.dart';
import 'inspection_sheet.dart';
import 'ship_screen.dart';
import 'storage_rows.dart';

/// One row of a queue: the website's table row, with the column names as labels. On wide screens the facts stand side
/// by side like the table; on a phone they wrap, so nothing hides behind a sideways scroll.
class QueueRowCard extends ConsumerWidget {
  const QueueRowCard({super.key, required this.row, required this.onShipped});
  final QueueRow row;
  final VoidCallback onShipped;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final k = context.k;
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 14),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: k.line)),
      ),
      child: switch (row) {
        final Parcel p => _parcel(context, ref, p),
        final WarehouseOrder o => _order(context, ref, o),
        final Shipment s => _shipment(context, ref, s),
        final StorageCustomer c => StorageCard(key: ValueKey(c.id), customer: c),
        final ServiceJob j => ServiceCard(key: ValueKey(j.id), job: j),
      },
    );
  }

  Widget _layout(BuildContext context, {required Widget head, required List<(String, String?)> facts, List<Widget> below = const []}) {
    final type = KinanType.of(context);
    final k = context.k;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 8,
      children: [
        head,
        Wrap(
          spacing: 24,
          runSpacing: 6,
          children: [
            for (final (label, value) in facts)
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    label,
                    style: type.body(size: 12, weight: FontWeight.w500, color: k.muted, height: 1.3),
                  ),
                  Text(value == null || value.isEmpty ? '—' : value, style: type.body(size: 14, height: 1.4)),
                ],
              ),
          ],
        ),
        ...below,
      ],
    );
  }

  Widget _head(Widget title, Widget? pill) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    spacing: 8,
    children: [
      Expanded(child: title),
      if (pill != null) Flexible(child: pill),
    ],
  );

  Widget _parcel(BuildContext context, WidgetRef ref, Parcel p) {
    final t = WarehouseLocalizations.of(context);
    final waiting = p.status == 'expected' && !p.unmatched;
    return _layout(
      context,
      head: _head(
        Code(p.tracking, size: 16),
        waiting
            ? null
            : p.unmatched
            ? KPill(t.unmatched, tone: PillTone.warn)
            : KPill(serverText(p.statusLabel, ref.watch(appLanguageProvider)), tone: p.status == 'qc_failed' ? PillTone.bad : PillTone.ok),
      ),
      facts: waiting
          ? [(t.carrier, p.carrier), (t.product, p.item), (t.shop, p.shop), (t.order, p.orderId == null ? null : shortRef(p.orderId!))]
          : [
              (t.product, p.item),
              (t.location, [p.warehouse, p.location].nonNulls.join(' · ')),
              (t.weightG, p.weightG == null ? null : '${p.weightG} g'),
              (t.receivedAt, shortDateTime(p.receivedAt)),
            ],
      below: [if (p.unmatched) _LinkOrder(key: ValueKey('link.${p.id}'), parcelId: p.id)],
    );
  }

  Widget _order(BuildContext context, WidgetRef ref, WarehouseOrder o) {
    final t = WarehouseLocalizations.of(context);
    final language = ref.watch(appLanguageProvider);
    final muted = KinanType.of(context).body(size: 13, color: context.k.muted);
    return _layout(
      context,
      head: _head(
        Code(shortRef(o.id), size: 16),
        KPill(
          serverText(o.statusLabel, language),
          tone: switch (o.status) {
            'ready_to_ship' => PillTone.ok,
            'attention' => PillTone.bad,
            _ => PillTone.warn,
          },
        ),
      ),
      facts: [
        (t.recipient, o.recipient),
        (t.destination, o.destination),
        (t.items, '${o.items}'),
        (t.parcels, '${o.parcelsReceived}/${o.parcelsTotal}'),
      ],
      below: [
        PackSteps(order: o),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: [
            if (o.hold) KPill(t.storedWait, tone: PillTone.warn),
            if (o.packaging != 'standard') KPill(o.packaging == 'protect' ? t.extraProtection : t.removeBoxes),
            if (o.qcPhotos > 0)
              KPill(
                switch (o.qcReview) {
                  'pending' => t.awaitingApproval,
                  'approved' => t.buyerApproved,
                  'problem' => t.buyerProblem,
                  'resolved' => t.resolved,
                  _ => t.inspectionPhotos,
                },
                tone: switch (o.qcReview) {
                  'approved' => PillTone.ok,
                  'problem' => PillTone.bad,
                  _ => PillTone.warn,
                },
              ),
          ],
        ),
        if (o.qcRequested && o.qcPhotos == 0) Text(t.photoRequested, style: muted),
        if (o.combineWith.isNotEmpty) Text(t.moreReady('${o.combineWith.length}'), style: muted),
        if (!o.canShip && o.status != 'ready_to_ship') Text(t.awaitingParcels, style: muted),
        if (o.canShip || o.takesPhotos)
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (o.canShip)
                WhButton(
                  key: Key('order.${o.id}.ship'),
                  label: t.ship,
                  onPressed: () async {
                    if (await openShip(context, o)) onShipped();
                  },
                ),
              if (o.takesPhotos)
                WhButton(
                  key: Key('order.${o.id}.photos'),
                  label: o.qcPhotos > 0 ? t.replacePhotos : t.addPhotos,
                  ghost: true,
                  onPressed: () => openInspection(context, o),
                ),
            ],
          ),
      ],
    );
  }

  Widget _shipment(BuildContext context, WidgetRef ref, Shipment s) {
    final t = WarehouseLocalizations.of(context);
    return _layout(
      context,
      head: _head(
        Code(s.tracking, size: 16),
        KPill(s.delivered ? t.delivered : t.inTransit, tone: s.delivered ? PillTone.ok : PillTone.warn),
      ),
      facts: [
        (t.order, shortRef(s.orderId)),
        (t.carrier, s.cost == null ? s.carrier : '${s.carrier} · ${t.cost('${s.cost}')}'),
        (t.destination, [s.city, s.country].where((x) => x.isNotEmpty).join(', ')),
        (t.parcels, '${s.parcels}'),
        (t.shippedAt, shortDateTime(s.shippedAt)),
      ],
      below: [
        _ShipmentDuty(key: ValueKey('duty.${s.id}.${s.duty.name}'), shipment: s),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            if (s.trackingUrl != null)
              WhButton(
                key: Key('shipment.${s.id}.track'),
                label: t.trackingNumber,
                ghost: true,
                icon: Icons.open_in_new,
                onPressed: () => ref.read(openExternalProvider)(s.trackingUrl!),
              ),
            if (s.hasLabel)
              Builder(
                builder: (c) => WhButton(
                  key: Key('shipment.${s.id}.label'),
                  label: t.label,
                  ghost: true,
                  icon: Icons.print_outlined,
                  onPressed: () => showLabel(c, ref, s.tracking, (repo) => repo.label(s.id)),
                ),
              ),
            if (!s.delivered) _ConfirmDelivery(key: ValueKey('deliver.${s.id}'), shipment: s),
          ],
        ),
      ],
    );
  }
}

/// Who pays the import duty of a box that already left: changed here, read by the customer on the order.
class _ShipmentDuty extends ConsumerStatefulWidget {
  const _ShipmentDuty({super.key, required this.shipment});
  final Shipment shipment;
  @override
  ConsumerState<_ShipmentDuty> createState() => _ShipmentDutyState();
}

class _ShipmentDutyState extends ConsumerState<_ShipmentDuty> {
  bool _busy = false;

  Future<void> _set(DutyPayer duty) async {
    if (_busy || duty == widget.shipment.duty || !await confirmDuty(context, duty) || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(warehouseRepositoryProvider).setDutyPayer(widget.shipment.id, duty);
      await ref.read(overviewProvider.notifier).load();
    } catch (e) {
      if (mounted) showKToast(context, warehouseErrorText(AppLocalizations.of(context), ref.read(appLanguageProvider), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => KField(
    label: WarehouseLocalizations.of(context).importDuty,
    child: DutyDropdown(key: Key('shipment.${widget.shipment.id}.duty'), value: widget.shipment.duty, onChanged: _busy ? null : _set),
  );
}

class _ConfirmDelivery extends ConsumerStatefulWidget {
  const _ConfirmDelivery({super.key, required this.shipment});
  final Shipment shipment;
  @override
  ConsumerState<_ConfirmDelivery> createState() => _ConfirmDeliveryState();
}

class _ConfirmDeliveryState extends ConsumerState<_ConfirmDelivery> {
  bool _busy = false;

  Future<void> _confirm() async {
    final t = WarehouseLocalizations.of(context);
    if (_busy || !await askConfirm(context, t.confirmDeliveryAsk) || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(warehouseRepositoryProvider).confirmDelivered(widget.shipment.orderId);
      await ref.read(overviewProvider.notifier).load();
    } catch (e) {
      if (mounted) showKToast(context, warehouseErrorText(AppLocalizations.of(context), ref.read(appLanguageProvider), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => WhButton(
    key: Key('shipment.${widget.shipment.id}.delivered'),
    label: WarehouseLocalizations.of(context).confirmDelivery,
    ghost: true,
    busy: _busy,
    onPressed: _confirm,
  );
}

/// An unmatched parcel: type the order it belongs to.
class _LinkOrder extends ConsumerStatefulWidget {
  const _LinkOrder({super.key, required this.parcelId});
  final String parcelId;
  @override
  ConsumerState<_LinkOrder> createState() => _LinkOrderState();
}

class _LinkOrderState extends ConsumerState<_LinkOrder> {
  final _order = TextEditingController();
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _order.dispose();
    super.dispose();
  }

  Future<void> _link() async {
    if (_busy || _order.text.trim().isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(warehouseRepositoryProvider).assign(widget.parcelId, _order.text.trim());
      await ref.read(overviewProvider.notifier).load();
    } catch (e) {
      if (mounted) setState(() => _error = warehouseErrorText(AppLocalizations.of(context), ref.read(appLanguageProvider), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 6,
      children: [
        Row(
          spacing: 8,
          children: [
            Expanded(
              child: TextField(
                key: Key('link.${widget.parcelId}.order'),
                controller: _order,
                textDirection: TextDirection.ltr,
                autocorrect: false,
                decoration: InputDecoration(hintText: t.orderId),
                onSubmitted: (_) => _link(),
              ),
            ),
            WhButton(key: Key('link.${widget.parcelId}.go'), label: t.link, ghost: true, busy: _busy, onPressed: _link),
          ],
        ),
        if (_error != null) KErrorText(_error!),
      ],
    );
  }
}

/// Pack-and-dispatch steps: parcels in → photos → buyer check → pack and ship (`packSteps()` on the website).
class PackSteps extends StatelessWidget {
  const PackSteps({super.key, required this.order});
  final WarehouseOrder order;

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    final k = context.k;
    final o = order;
    final steps = [
      (o.parcelsTotal > 0 && o.parcelsReceived >= o.parcelsTotal, t.stepIn(o.parcelsReceived, o.parcelsTotal)),
      if (o.qcRequested || o.qcPhotos > 0) ...[
        (o.qcPhotos > 0, t.stepPhotos),
        (o.qcReview == 'approved' || o.qcReview == 'resolved', t.stepChecked),
      ],
      (o.canShip, t.stepPack),
    ];
    final current = steps.indexWhere((s) => !s.$1);
    return Wrap(
      spacing: 4,
      runSpacing: 4,
      children: [
        for (final (i, (done, label)) in steps.indexed)
          Container(
            padding: const EdgeInsetsDirectional.symmetric(horizontal: 8, vertical: 2),
            decoration: BoxDecoration(
              color: done
                  ? k.ok.withValues(alpha: .14)
                  : i == current
                  ? k.jade
                  : k.chip,
              borderRadius: AppRadius.pill,
            ),
            child: Text(
              done ? '✓ $label' : label,
              style: KinanType.of(context).body(
                size: 12,
                weight: i == current ? FontWeight.w600 : FontWeight.w400,
                height: 1.4,
                color: done
                    ? k.ok
                    : i == current
                    ? k.jadeInk
                    : k.muted,
              ),
            ),
          ),
      ],
    );
  }
}
