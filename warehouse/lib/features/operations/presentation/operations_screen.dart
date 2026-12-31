// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/notifications/notifications_bell.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/warehouse_format.dart';
import '../../../core/warehouse_theme.dart';
import '../../../core/warehouse_ui.dart';
import '../../../l10n/warehouse_localizations.dart';
import '../domain/warehouse_models.dart';
import '../operations_module.dart';
import 'queue_list.dart';
import 'receive_form.dart';

/// The whole warehouse page: refresh, six counters, "Receive parcel" and the queues.
class OperationsScreen extends ConsumerStatefulWidget {
  const OperationsScreen({super.key, required this.user, required this.onAccount});
  final SessionUser user;
  final VoidCallback onAccount;

  @override
  ConsumerState<OperationsScreen> createState() => _OperationsScreenState();
}

class _OperationsScreenState extends ConsumerState<OperationsScreen> with WidgetsBindingObserver {
  final _search = TextEditingController();
  final _queueTitle = GlobalKey();
  WarehouseQueue _queue = WarehouseQueue.expected;
  String _status = '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _search.dispose();
    super.dispose();
  }

  /// Another member of staff may have worked meanwhile.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final last = ref.read(overviewProvider).updatedAt;
    if (state == AppLifecycleState.resumed && last != null && DateTime.now().difference(last) > const Duration(minutes: 1)) {
      ref.read(overviewProvider.notifier).load();
    }
  }

  void _select(WarehouseQueue queue, [String status = '']) => setState(() {
    _queue = queue;
    _status = status;
    _search.clear();
  });

  void _openCounter(WarehouseQueue queue, String status) {
    _select(queue, status);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final c = _queueTitle.currentContext;
      if (c != null && c.mounted) Scrollable.ensureVisible(c, duration: const Duration(milliseconds: 250));
    });
  }

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final o = ref.watch(overviewProvider);
    final data = o.data;
    final name = widget.user.name.isEmpty ? widget.user.email : widget.user.name;
    final failed = o.failure != null;
    final wide = MediaQuery.sizeOf(context).width >= 700;
    final side = wide ? 32.0 : 12.0;
    final heading = KBand(
      title: t.operations,
      art: KArt.shelf,
      color: WarehouseTheme.bandFill,
      children: [
        const SizedBox(height: 4),
        Semantics(
          liveRegion: true,
          child: Row(
            children: [
              // Red cannot be read on the blue band: a failed refresh is marked with a sign, not only in words.
              if (failed)
                const Padding(
                  padding: EdgeInsetsDirectional.only(end: 6),
                  child: Icon(Icons.warning_amber_rounded, size: 18, color: KBand.onBand),
                ),
              Flexible(
                child: Text(
                  o.loading
                      ? t.loadingData
                      : failed
                      ? t.refreshFailed
                      : t.lastUpdated(shortDateTime(o.updatedAt)),
                  key: const Key('overview.status'),
                  style: type.body(size: 14, weight: failed ? FontWeight.w700 : FontWeight.w400, color: KBand.onBand),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        WhButton(
          key: const Key('overview.refresh'),
          label: t.refresh,
          ghost: true,
          onPressed: o.loading ? null : ref.read(overviewProvider.notifier).load,
        ),
      ],
    );
    final rows = data == null ? const <QueueRow>[] : _queue.rowsOf(data);
    final matches = filterRows(rows, status: _status, query: _search.text);
    return Scaffold(
      appBar: AppBar(
        title: const WarehouseBrand(),
        actions: [
          // Its notifications are about this very page: opening one shows fresh queues.
          KNotificationsBell(app: 'warehouse', onOpen: (_, _) => ref.read(overviewProvider.notifier).load().ignore()),
          IconButton(
            key: const Key('home.account'),
            tooltip: t.account,
            onPressed: widget.onAccount,
            icon: KAvatar(name: name, url: widget.user.avatar, size: 40, fill: context.k.marigold, ink: context.k.marigoldInk),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: ref.read(overviewProvider.notifier).load,
          child: CustomScrollView(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            physics: const AlwaysScrollableScrollPhysics(),
            slivers: [
              SliverPadding(
                padding: EdgeInsetsDirectional.fromSTEB(side, 20, side, 0),
                sliver: SliverToBoxAdapter(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: 16,
                    children: [
                      heading,
                      if (data != null) _Counters(counts: data.counts, queue: _queue, status: _status, onOpen: _openCounter),
                      const ReceiveForm(),
                      _queueTools(rows.length, matches.length, hasData: data != null),
                    ],
                  ),
                ),
              ),
              SliverPadding(
                padding: EdgeInsetsDirectional.symmetric(horizontal: side),
                sliver: DecoratedSliver(
                  decoration: BoxDecoration(color: k.surface),
                  sliver: data == null
                      ? SliverToBoxAdapter(
                          child: SizedBox(
                            height: 200,
                            child: failed
                                ? ErrorView(error: o.failure, onRetry: ref.read(overviewProvider.notifier).load)
                                : const LoadingView(),
                          ),
                        )
                      : matches.isEmpty
                      ? SliverToBoxAdapter(
                          child: KEmptyState(key: const Key('queue.empty'), art: _emptyArt, title: _emptyText(t)),
                        )
                      : SliverList.builder(
                          itemCount: matches.length,
                          itemBuilder: (_, i) => QueueRowCard(row: matches[i], onShipped: () => _select(WarehouseQueue.shipments)),
                        ),
                ),
              ),
              SliverPadding(
                padding: EdgeInsetsDirectional.symmetric(horizontal: side),
                sliver: const SliverToBoxAdapter(child: _Addresses()),
              ),
              const SliverToBoxAdapter(child: WarehouseFooter()),
            ],
          ),
        ),
      ),
    );
  }

  /// The thing that will be in the queue, as on the website (`EMPTY` in public/warehouse.html).
  KArt get _emptyArt => _status.isNotEmpty || _search.text.trim().isNotEmpty
      ? KArt.search
      : switch (_queue) {
          WarehouseQueue.expected => KArt.van,
          WarehouseQueue.stock || WarehouseQueue.storage => KArt.shelf,
          WarehouseQueue.services => KArt.inspect,
          WarehouseQueue.orders => KArt.pack,
          WarehouseQueue.shipments => KArt.label,
        };

  String _emptyText(WarehouseLocalizations t) => _status.isNotEmpty || _search.text.trim().isNotEmpty
      ? t.noMatches
      : switch (_queue) {
          WarehouseQueue.expected => t.noExpected,
          WarehouseQueue.stock => t.emptyWarehouse,
          WarehouseQueue.storage => t.noStorage,
          WarehouseQueue.services => t.noServices,
          WarehouseQueue.orders => t.noOrders,
          WarehouseQueue.shipments => t.noShipments,
        };

  Widget _queueTools(int total, int shown, {required bool hasData}) {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    String name(String s) => switch (s) {
      'received' => t.received,
      'qc_failed' => t.qcFailed,
      'unmatched' => t.unmatched,
      'ready_to_ship' => t.readyToShip,
      'awaiting_parcels' => t.awaitingParcels,
      'attention' => t.needsAttention,
      'hold' => t.storedWait,
      'in_transit' => t.inTransit,
      'kinan_ship' => t.bookedKinanShip,
      'to_measure' => t.toMeasure,
      'paid' => t.toDo,
      'review' => t.waitingCustomer,
      'problem' => t.customerProblem,
      _ => t.delivered,
    };
    final search = KField(
      label: t.searchQueue,
      child: TextField(
        key: const Key('queue.search'),
        controller: _search,
        autocorrect: false,
        textInputAction: TextInputAction.search,
        decoration: const InputDecoration(prefixIcon: Icon(Icons.search)),
        onChanged: (_) => setState(() {}),
      ),
    );
    final status = KField(
      label: t.status,
      child: DropdownButtonFormField<String>(
        key: ValueKey('queue.status.${_queue.name}.$_status'),
        initialValue: _status,
        isExpanded: true,
        items: [
          DropdownMenuItem(value: '', child: Text(t.allStatuses)),
          for (final s in _queue.statuses)
            DropdownMenuItem(
              value: s,
              child: Text(name(s), overflow: TextOverflow.ellipsis),
            ),
        ],
        onChanged: _queue.statuses.isEmpty ? null : (v) => setState(() => _status = v ?? ''),
      ),
    );
    final clear = WhButton(key: const Key('queue.clear'), label: t.clearFilters, ghost: true, onPressed: () => _select(_queue));
    return Container(
      key: _queueTitle,
      padding: const EdgeInsetsDirectional.fromSTEB(12, 16, 12, 12),
      decoration: BoxDecoration(
        color: k.surface,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(12)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: [
          Row(
            children: [
              Expanded(child: Text(t.queues, style: type.h2)),
              if (hasData)
                Text(
                  '$shown / $total',
                  key: const Key('queue.count'),
                  textDirection: TextDirection.ltr,
                  style: type.body(size: 13, color: k.muted),
                ),
            ],
          ),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              spacing: 4,
              children: [
                for (final q in WarehouseQueue.values)
                  _Tab(
                    key: Key('queue.tab.${q.name}'),
                    label: switch (q) {
                      WarehouseQueue.expected => t.expected,
                      WarehouseQueue.stock => t.inStock,
                      WarehouseQueue.storage => t.customerStorage,
                      WarehouseQueue.services => t.customerServices,
                      WarehouseQueue.orders => t.orders,
                      WarehouseQueue.shipments => t.shipments,
                    },
                    selected: q == _queue,
                    onTap: () => _select(q),
                  ),
              ],
            ),
          ),
          if (hasData)
            if (MediaQuery.sizeOf(context).width >= 700)
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                spacing: 8,
                children: [
                  Expanded(flex: 2, child: search),
                  Expanded(child: status),
                  clear,
                ],
              )
            else ...[
              search,
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                spacing: 8,
                children: [
                  Expanded(child: status),
                  Flexible(child: clear),
                ],
              ),
            ],
        ],
      ),
    );
  }
}

/// "Our warehouses": where parcels are sent to, added by the owner in Admin.
class _Addresses extends ConsumerWidget {
  const _Addresses();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final list = ref.watch(addressesProvider).value ?? const <WarehouseAddress>[];
    if (list.isEmpty) return const SizedBox.shrink();
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final muted = type.body(size: 14, color: context.k.muted);
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: 16),
      child: KPanel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 12,
          children: [
            Text(t.ourWarehouses, style: type.h2),
            for (final w in list)
              SelectionArea(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(w.name, style: type.body(weight: FontWeight.w700)),
                    Text(w.address, style: muted, textDirection: TextDirection.ltr),
                    if (w.localAddress != null) Text(w.localAddress!),
                    if (w.hours != null) Text(w.hours!, style: muted),
                    if (w.pending) Text(t.noAddressYet, style: muted),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _Tab extends StatelessWidget {
  const _Tab({super.key, required this.label, required this.selected, required this.onTap});
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return Semantics(
      button: true,
      selected: selected,
      child: KKey3d(
        edge: selected ? k.keyEdge(k.jade) : null,
        radius: AppRadius.sm,
        child: Material(
          color: selected ? k.jade : Colors.transparent,
          borderRadius: AppRadius.sm,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Container(
              constraints: const BoxConstraints(minHeight: 52),
              alignment: Alignment.center,
              padding: const EdgeInsetsDirectional.symmetric(horizontal: 16),
              child: Text(
                label,
                style: KinanType.of(context).body(size: 15, weight: FontWeight.w600, color: selected ? k.jadeInk : k.muted),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The six numbers. Colour by meaning, only when there are some: failed checks red, parcels to match yellow, orders to
/// send green.
class _Counters extends StatelessWidget {
  const _Counters({required this.counts, required this.queue, required this.status, required this.onOpen});
  final Map<String, int> counts;
  final WarehouseQueue queue;
  final String status;
  final void Function(WarehouseQueue queue, String status) onOpen;

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final items = [
      ('expected', t.expectedParcels, WarehouseQueue.expected, '', null),
      ('in_stock', t.inStock, WarehouseQueue.stock, '', null),
      ('ready_orders', t.readyOrders, WarehouseQueue.orders, 'ready_to_ship', KTone.green),
      ('qc_failed', t.qcFailed, WarehouseQueue.stock, 'qc_failed', KTone.red),
      ('unmatched', t.unmatched, WarehouseQueue.stock, 'unmatched', KTone.yellow),
      ('in_transit', t.inTransitShipments, WarehouseQueue.shipments, 'in_transit', null),
    ];
    return LayoutBuilder(
      builder: (context, box) {
        final columns = box.maxWidth > 900
            ? 6
            : box.maxWidth > 456
            ? 3
            : 2;
        final width = (box.maxWidth - 10 * (columns - 1)) / columns;
        return Wrap(
          spacing: 10,
          runSpacing: 10,
          children: [
            for (final (key, label, q, s, tone) in items)
              SizedBox(
                width: width,
                child: Semantics(
                  button: true,
                  selected: q == queue && s == status,
                  child: KRaised(
                    radius: AppRadius.md,
                    child: Material(
                      clipBehavior: Clip.antiAlias,
                      color: q == queue && s == status ? k.jadeSoft : k.surface,
                      shape: RoundedRectangleBorder(
                        borderRadius: AppRadius.md,
                        side: BorderSide(color: q == queue && s == status ? k.jade : k.line),
                      ),
                      child: InkWell(
                        key: Key('count.$key'),
                        onTap: () => onOpen(q, s),
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 92),
                          padding: const EdgeInsetsDirectional.all(12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(label, style: type.body(size: 14, height: 1.3)),
                              Text(
                                '${counts[key] ?? 0}',
                                style: type
                                    .body(
                                      size: 30,
                                      weight: FontWeight.w700,
                                      height: 1.3,
                                      color: (counts[key] ?? 0) == 0
                                          ? k.ink
                                          : switch (tone) {
                                              KTone.red => k.bad,
                                              KTone.yellow => k.warn,
                                              KTone.green => k.ok,
                                              null => k.ink,
                                            },
                                    )
                                    .copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}
