// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_device/browser_sign_in.dart' show openExternalProvider;
import 'package:material_ui/material_ui.dart';

import '../../../core/pdf_share.dart';
import '../../../core/warehouse_errors.dart';
import '../../../core/warehouse_format.dart';
import '../../../core/warehouse_ui.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/warehouse_localizations.dart';
import '../domain/warehouse_models.dart';
import '../operations_module.dart';
import 'duty_field.dart';
import 'scanner_screen.dart';

/// Answers true when the order was shipped.
Future<bool> openShip(BuildContext context, WarehouseOrder order) async =>
    await Navigator.of(context).push(MaterialPageRoute<bool>(fullscreenDialog: true, builder: (_) => ShipOrderScreen(order: order))) ??
    false;

/// Shows a label: the PDF in the share sheet (print, save), or the courier's page in the browser.
Future<void> showLabel(
  BuildContext context,
  WidgetRef ref,
  String tracking,
  Future<LabelDocument> Function(WarehouseRepository repo) read,
) async {
  final shared = AppLocalizations.of(context);
  final box = context.findRenderObject();
  final origin = box is RenderBox && box.hasSize ? box.localToGlobal(Offset.zero) & box.size : const Rect.fromLTWH(0, 0, 1, 1);
  try {
    final doc = await read(ref.read(warehouseRepositoryProvider));
    switch (doc) {
      case LabelPdf(:final bytes):
        await ref.read(pdfSharerProvider)(bytes, 'label-${tracking.replaceAll(RegExp(r'[^\w-]'), '_')}.pdf', origin);
      case LabelLink(:final url):
        if (!await ref.read(openExternalProvider)(url) && context.mounted) showKToast(context, shared.errorGeneric);
    }
  } catch (e) {
    if (!context.mounted) return;
    showKToast(context, e is NotAPdf ? shared.errorGeneric : warehouseErrorText(shared, ref.read(appLanguageProvider), e));
  }
}

class ShipOrderScreen extends ConsumerStatefulWidget {
  const ShipOrderScreen({super.key, required this.order});
  final WarehouseOrder order;

  @override
  ConsumerState<ShipOrderScreen> createState() => _ShipOrderScreenState();
}

class _ShipOrderScreenState extends ConsumerState<ShipOrderScreen> {
  late final _weight = TextEditingController(text: widget.order.weightG?.toString() ?? '');
  final _length = TextEditingController();
  final _width = TextEditingController();
  final _height = TextEditingController();
  final _cost = TextEditingController();
  final _tracking = TextEditingController();
  late final Set<String> _with;
  String? _carrier;
  String? _error;
  RatesAnswer? _rates;
  BookedLabel? _booked;
  DutyPayer _duty = DutyPayer.unknown;

  /// An earlier purchase without a clear end: the server refuses another one until staff looked at the courier's site.
  late LabelPurchase? _purchase = widget.order.labelPurchase;

  /// 'rates', 'ship' or the index of the label being bought: one thing at a time.
  Object? _busy;

  /// A label request ended without an answer: no second purchase from this screen.
  bool _unsure = false;

  @override
  void initState() {
    super.initState();
    final o = widget.order;
    final all = ref.read(overviewProvider).data?.orders ?? const <WarehouseOrder>[];
    _with = {
      for (final x in all)
        if (o.combineWith.contains(x.id) && x.shipGroup != null && x.shipGroup == o.shipGroup) x.id,
    };
  }

  @override
  void dispose() {
    for (final c in [_weight, _length, _width, _height, _cost, _tracking]) {
      c.dispose();
    }
    super.dispose();
  }

  BoxDetails? _box() {
    final grams = int.tryParse(_weight.text);
    if (grams == null || grams < 1) {
      setState(() => _error = WarehouseLocalizations.of(context).weightFirst);
      return null;
    }
    return BoxDetails(
      weightG: grams,
      lengthCm: int.tryParse(_length.text),
      widthCm: int.tryParse(_width.text),
      heightCm: int.tryParse(_height.text),
      withOrders: [..._with],
    );
  }

  Future<void> _run(Object what, Future<void> Function() action, {void Function(Object e)? onError}) async {
    if (_busy != null) return;
    setState(() {
      _busy = what;
      _error = null;
    });
    try {
      await action();
    } catch (e) {
      if (mounted) {
        setState(() => _error = warehouseErrorText(AppLocalizations.of(context), ref.read(appLanguageProvider), e));
        onError?.call(e);
      }
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Future<void> _getRates() async {
    final box = _box();
    if (box == null) return;
    await _run('rates', () async {
      setState(() => _rates = null);
      final r = await ref.read(warehouseRepositoryProvider).rates(widget.order.id, box);
      if (mounted) setState(() => _rates = r);
    });
  }

  Future<void> _buy(int index, CourierRate rate) async {
    final t = WarehouseLocalizations.of(context);
    final box = _box();
    if (box == null || _busy != null) return;
    final ok = await askConfirm(
      context,
      t.confirmLabel('${rate.carrierLabel} ${rate.service}'.trim(), '${rate.price} ${rate.currency}'),
      yes: t.buyLabel,
    );
    if (!ok || !mounted || !await confirmDuty(context, _duty) || !mounted) return;
    await _run(
      index,
      () async {
        final s = await ref.read(warehouseRepositoryProvider).buyLabel(widget.order.id, rate, box, duty: _duty);
        if (mounted) setState(() => _booked = s);
        ref.read(overviewProvider.notifier).load().ignore();
      },
      onError: (e) {
        // The courier may have booked it and charged Kinan: never offer a blind second purchase.
        final kind = e is ApiException ? e.kind : null;
        if (kind == ApiErrorKind.timeout || kind == ApiErrorKind.unknown) {
          setState(() {
            _unsure = true;
            _error = t.labelUnsure;
          });
          ref.read(overviewProvider.notifier).load().ignore();
        }
      },
    );
  }

  Future<void> _shipByHand(List<String> carriers) async {
    final box = _box();
    if (box == null) return;
    if (_tracking.text.trim().isEmpty) return setState(() => _error = WarehouseLocalizations.of(context).trackingRequired);
    if (!await confirmDuty(context, _duty) || !mounted) return;
    await _run('ship', () async {
      final nav = Navigator.of(context);
      await ref
          .read(warehouseRepositoryProvider)
          .ship(
            widget.order.id,
            carrier: _carrier ?? carriers.first,
            tracking: _tracking.text.trim(),
            box: box,
            cost: _cost.text,
            duty: _duty,
          );
      ref.read(overviewProvider.notifier).load().ignore();
      nav.pop(true);
    });
  }

  Future<void> _notBooked() async {
    if (!await askConfirm(context, WarehouseLocalizations.of(context).nothingBookedAsk) || !mounted) return;
    await _run('unclear', () async {
      await ref.read(warehouseRepositoryProvider).labelNotBooked(widget.order.id);
      if (mounted) {
        setState(() {
          _purchase = null;
          _unsure = false;
        });
      }
      ref.read(overviewProvider.notifier).load().ignore();
    });
  }

  Widget _purchaseNotice(LabelPurchase p) {
    final t = WarehouseLocalizations.of(context);
    final k = context.k;
    final facts = [p.carrier, p.tracking].nonNulls.join(' · ');
    return Semantics(
      liveRegion: true,
      container: true,
      child: Container(
        key: const Key('ship.purchase'),
        padding: const EdgeInsetsDirectional.all(12),
        decoration: BoxDecoration(color: k.warn.withValues(alpha: .12), borderRadius: AppRadius.sm),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 8,
          children: [
            Text(switch (p.state) {
              'buying' => t.labelBuying,
              'bought' => t.labelBought,
              _ => t.labelUnclear,
            }, style: KinanType.of(context).body(weight: FontWeight.w700)),
            if (facts.isNotEmpty) Text(facts),
            if (p.state != 'buying') ...[
              Text(t.labelLook),
              WhButton(
                key: const Key('ship.notBooked'),
                label: t.nothingBooked,
                ghost: true,
                block: true,
                busy: _busy == 'unclear',
                onPressed: _notBooked,
              ),
            ],
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    final booked = _booked;
    return PopScope(
      canPop: _busy == null && booked == null,
      onPopInvokedWithResult: (popped, _) {
        if (!popped && _busy == null && booked != null) Navigator.of(context).pop(true);
      },
      child: Scaffold(
        appBar: AppBar(title: Text(booked == null ? t.shipOrder(shortRef(widget.order.id)) : t.shippedDone)),
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 640),
              child: ListView(
                padding: const EdgeInsetsDirectional.all(AppSpacing.page),
                children: [KPanel(child: booked == null ? _form() : _done(booked))],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _done(BookedLabel s) {
    final t = WarehouseLocalizations.of(context);
    return Column(
      key: const Key('ship.booked'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        Text(s.carrier, style: KinanType.of(context).h3),
        Code(s.tracking, size: 18),
        if (s.hasLabel)
          Builder(
            builder: (c) => WhButton(
              key: const Key('ship.print'),
              label: t.printLabel,
              icon: Icons.print_outlined,
              block: true,
              onPressed: () => showLabel(c, ref, s.tracking, (repo) => repo.label(s.shipmentId)),
            ),
          )
        else
          Text(t.noLabel),
        WhButton(key: const Key('ship.close'), label: t.close, ghost: true, block: true, onPressed: () => Navigator.of(context).pop(true)),
      ],
    );
  }

  Widget _form() {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final o = widget.order;
    final language = ref.watch(appLanguageProvider);
    final couriers = ref.watch(couriersProvider).value ?? const Couriers();
    final carriers = couriers.carriers.isEmpty ? const ['Other'] : couriers.carriers;
    final orders = {for (final x in ref.watch(overviewProvider).data?.orders ?? const <WarehouseOrder>[]) x.id: x};
    final muted = type.body(size: 13, color: k.muted);
    Widget number(String key, TextEditingController c, String hint, {String? label}) => TextField(
      key: Key(key),
      controller: c,
      textDirection: TextDirection.ltr,
      keyboardType: TextInputType.number,
      inputFormatters: const [WholeNumberFormatter()],
      decoration: InputDecoration(hintText: hint, semanticCounterText: label),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 14,
      children: [
        Text('${o.recipient} · ${o.destination} · ${t.itemsCount('${o.items}')}', style: muted),
        if (_purchase case final p?) _purchaseNotice(p),
        if (o.combineWith.isNotEmpty)
          Container(
            padding: const EdgeInsetsDirectional.all(12),
            decoration: ShapeDecoration(
              shape: RoundedRectangleBorder(
                borderRadius: AppRadius.md,
                side: BorderSide(color: k.line),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(t.sameBox, style: type.body(weight: FontWeight.w700)),
                for (final id in o.combineWith)
                  Material(
                    type: MaterialType.transparency,
                    child: CheckboxListTile(
                      key: Key('ship.with.$id'),
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                      value: _with.contains(id),
                      title: Text('${t.order} ${shortRef(id)}${orders[id] == null ? '' : ' · ${t.itemsCount('${orders[id]!.items}')}'}'),
                      onChanged: (v) => setState(() {
                        v == true ? _with.add(id) : _with.remove(id);
                        _rates = null; // the prices were for another box
                      }),
                    ),
                  ),
                Text(t.oneBox, style: muted),
              ],
            ),
          ),
        KField(label: t.weightG, child: number('ship.weight', _weight, '')),
        KField(
          label: t.boxCm,
          child: Row(
            spacing: 6,
            children: [
              Expanded(child: number('ship.length', _length, '30', label: t.length)),
              Expanded(child: number('ship.width', _width, '20', label: t.width)),
              Expanded(child: number('ship.height', _height, '10', label: t.height)),
            ],
          ),
        ),
        KField(
          label: t.dutyWho,
          child: DutyDropdown(key: const Key('ship.duty'), value: _duty, onChanged: (d) => setState(() => _duty = d)),
        ),
        Text(t.dutyHint, style: muted),
        if (couriers.connected) ...[
          WhButton(
            key: const Key('ship.rates'),
            label: _busy == 'rates' ? t.askingCouriers : t.getPrices,
            busy: _busy == 'rates',
            block: true,
            onPressed: _unsure || _purchase != null ? null : _getRates,
          ),
          Text(couriers.names.join(' · '), style: muted),
          if (_rates case final r?) ...[
            for (final (i, x) in r.rates.indexed) _rate(i, x, couriers),
            for (final m in r.errors) KErrorText(serverText(m, language)),
            if (r.rates.isEmpty && r.errors.isEmpty) Text(t.noPrices, style: muted),
          ],
          const Divider(),
        ],
        Text(couriers.connected ? t.orByHand : t.courierDetails, style: type.h3),
        KField(
          label: t.courier,
          child: DropdownButtonFormField<String>(
            key: const Key('ship.carrier'),
            initialValue: _carrier,
            hint: Text(serverText(carriers.first, language)),
            isExpanded: true,
            items: [for (final c in carriers) DropdownMenuItem(value: c, child: Text(serverText(c, language)))],
            onChanged: (v) => setState(() => _carrier = v),
          ),
        ),
        KField(
          label: t.courierCost,
          child: TextField(
            key: const Key('ship.cost'),
            controller: _cost,
            textDirection: TextDirection.ltr,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            inputFormatters: const [AmountFormatter()],
            decoration: InputDecoration(hintText: t.costHint),
          ),
        ),
        KField(
          label: t.trackingNumber,
          child: TrackingField(
            controller: _tracking,
            onScan: () async {
              final code = await ref.read(scanBarcodeProvider)(context);
              if (mounted && code != null) setState(() => _tracking.text = code);
            },
          ),
        ),
        if (_error != null) KErrorText(_error!, key: const Key('ship.error')),
        WhButton(
          key: const Key('ship.submit'),
          label: t.shipByHand,
          block: true,
          busy: _busy == 'ship',
          onPressed: () => _shipByHand(carriers),
        ),
      ],
    );
  }

  Widget _rate(int i, CourierRate x, Couriers couriers) {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final eta = x.eta;
    final details = [
      if (x.via != null) t.via(x.via!),
      if (x.ddpConfirmed) 'DDP' else if (x.ddp) t.ddpUnconfirmed,
      if (eta != null && eta.isNotEmpty) x.via != null ? eta : t.arrives(eta.length > 10 ? eta.substring(0, 10) : eta),
    ].join(' · ');
    return Container(
      key: Key('rate.$i'),
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: k.surface,
        border: Border.all(color: k.line),
        boxShadow: k.raised,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 6,
        children: [
          Text([x.carrierLabel, x.service].where((s) => s.isNotEmpty).join(' · '), style: type.body(weight: FontWeight.w700)),
          if (details.isNotEmpty) Text(details, style: type.body(size: 13, color: k.muted)),
          Row(
            children: [
              Expanded(
                child: Text(
                  '${x.price} ${x.currency}',
                  textDirection: TextDirection.ltr,
                  style: type.body(weight: FontWeight.w700),
                ),
              ),
              if (x.carrier == 'easypost' && !couriers.easypostLabels)
                Text(t.priceOnly, style: type.body(size: 13, color: k.muted))
              else
                WhButton(
                  key: Key('rate.$i.buy'),
                  label: _busy == i ? t.booking : t.buyLabel,
                  busy: _busy == i,
                  onPressed: _unsure || _purchase != null ? null : () => _buy(i, x),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
