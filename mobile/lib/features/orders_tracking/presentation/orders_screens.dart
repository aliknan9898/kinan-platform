// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'order_sections.dart';

import 'package:flutter/services.dart' show Clipboard, ClipboardData;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:kinan_core/core/ui/k_step_indicator.dart';
import 'package:kinan_core/core/ui/tracking_route_header.dart';
import 'package:kinan_core/core/ui/tracking_timeline_card.dart';
import 'package:material_ui/material_ui.dart';
import 'package:uuid/uuid.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/shell_tab.dart';
import '../../catalog/catalog_module.dart' show StorePage;
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/auth_module.dart';
import '../../cart_checkout/cart_module.dart';
import '../../cart_checkout/domain/delivery_estimate.dart';
import '../../cart_checkout/domain/payment.dart';
import '../../rma_returns/rma_module.dart';
import '../../../core/money/money.dart';
import '../domain/order_summary.dart';
import '../domain/order_tracking.dart';
import '../orders_module.dart';

/// Customer-facing label of a backend order status code (the backend label is English only).
String orderStatusText(AppLocalizations t, String status) => switch (status) {
  'pending_payment' => t.statusPendingPayment,
  'paid' => t.statusPaid,
  'procuring' || 'awaiting_parcels' || 'ready_to_ship' => t.statusProcessing,
  'shipped' => t.statusShipped,
  'delivered' => t.statusDelivered,
  'cancelled' => t.statusCancelled,
  'refunded' => t.statusRefunded,
  _ => t.statusAttention,
};

/// `pill(label, cls)` of the website's ORDER_STATUS table.
PillTone orderStatusTone(String status) => switch (status) {
  'delivered' || 'paid' || 'shipped' => PillTone.ok,
  'cancelled' || 'refunded' || 'attention' => PillTone.bad,
  'pending_payment' => PillTone.warn,
  _ => PillTone.neutral,
};

class OrderStatusChip extends StatelessWidget {
  const OrderStatusChip({super.key, required this.status});
  final String status;

  @override
  Widget build(BuildContext context) => KPill(orderStatusText(AppLocalizations.of(context), status), tone: orderStatusTone(status));
}

/// Short reference the website shows (`#` + last 8 characters of the id, upper case).
String orderRef(String id) => (id.length > 8 ? id.substring(id.length - 8) : id).toUpperCase();

/// The signed-in customer's orders (`ordersList()` in public/shop.html); guests see the sign-in panel.
class OrdersScreen extends StatelessWidget {
  const OrdersScreen({super.key});

  static Route<void> route() => MaterialPageRoute<void>(
    settings: const RouteSettings(name: '/orders'),
    builder: (_) => const OrdersScreen(),
  );

  @override
  Widget build(BuildContext context) => StorePage(
    child: SignInGate(
      guestHeader: KButton(label: AppLocalizations.of(context).guestTrack, onPressed: () => Navigator.pushNamed(context, "/track")),
      child: const _OrdersList(),
    ),
  );
}

class _OrdersList extends ConsumerStatefulWidget {
  const _OrdersList();

  @override
  ConsumerState<_OrdersList> createState() => _OrdersListState();
}

class _OrdersListState extends ConsumerState<_OrdersList> {
  final selected = <String>{};
  bool selecting = false, busy = false;
  final keys = <String, String>{};
  Future<void> hide(List<String> ids) async {
    if (busy || ids.isEmpty) return;
    final t = AppLocalizations.of(context);
    setState(() => busy = true);
    try {
      final yes = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          content: Text(t.ordersConfirm),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t.acCancel)),
            TextButton(onPressed: () => Navigator.pop(c, true), child: Text(t.ordersHide)),
          ],
        ),
      );
      if (yes != true || !mounted) return;
      await ref.read(ordersRepositoryProvider).hide(ids, keys.putIfAbsent(ids.join(','), () => const Uuid().v4()));
      if (!mounted) return;
      selecting = false;
      selected.clear();
      keys.clear();
      ref.invalidate(ordersListProvider);
      showKToast(context, t.ordersHidden);
    } catch (e) {
      if (mounted) showKToast(context, errorText(t, e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    return ref
        .watch(ordersListProvider)
        .when(
          loading: () => const LoadingView(),
          error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(ordersListProvider)),
          data: (orders) {
            final eligible = orders.where((o) => o.hideable).map((o) => o.id);
            final ids = eligible.where(selected.contains).toList();
            return RefreshIndicator(
              onRefresh: () => ref.refresh(ordersListProvider.future),
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsetsDirectional.all(AppSpacing.page),
                children: [
                  Row(
                    children: [
                      Expanded(child: Text(t.ordYourOrders, style: type.h1)),
                      if (eligible.isNotEmpty || selecting)
                        KButton(
                          small: true,
                          variant: KButtonVariant.ghost,
                          label: selecting ? t.acCancel : t.ordersSelect,
                          onPressed: busy
                              ? null
                              : () => setState(() {
                                  selecting = !selecting;
                                  selected.clear();
                                }),
                        ),
                    ],
                  ),
                  if (selecting)
                    Wrap(
                      spacing: AppSpacing.sm,
                      children: [
                        KButton(
                          label: t.ordersAll,
                          small: true,
                          onPressed: busy ? null : () => setState(() => selected.addAll(eligible.take(200))),
                        ),
                        KButton(
                          label: '${t.ordersHide} (${ids.length})',
                          small: true,
                          variant: KButtonVariant.danger,
                          onPressed: busy || ids.isEmpty ? null : () => hide(ids),
                        ),
                      ],
                    ),
                  const SizedBox(height: AppSpacing.lg),
                  if (orders.isEmpty)
                    KEmptyState(
                      key: const Key('orders.empty'),
                      title: t.ordEmptyTitle,
                      message: t.ordEmptyBody,
                      action: KButton(label: t.ordStartShopping, onPressed: () => ref.read(shellTabProvider.notifier).show(ShellTab.shop)),
                    )
                  else
                    KPanel(
                      padding: EdgeInsetsDirectional.zero,
                      child: Column(
                        children: [
                          for (final (i, o) in orders.indexed) ...[
                            if (i > 0) Divider(height: 1, color: context.k.line),
                            Row(
                              children: [
                                if (selecting && o.hideable)
                                  Checkbox(
                                    value: selected.contains(o.id),
                                    onChanged: busy
                                        ? null
                                        : (v) => setState(() {
                                            if (v == true && ids.length < 200) {
                                              selected.add(o.id);
                                            } else {
                                              selected.remove(o.id);
                                            }
                                          }),
                                  ),
                                Expanded(
                                  child: IgnorePointer(
                                    ignoring: selecting,
                                    child: _OrderRow(order: o, lang: lang),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                ],
              ),
            );
          },
        );
  }
}

/// `.orderrow`: thumbnail, title, "#REF · date · N items", total and status pill.
class _OrderRow extends StatelessWidget {
  const _OrderRow({required this.order, required this.lang});
  final OrderSummary order;
  final String lang;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final placed = order.placedAt;
    return InkWell(
      key: Key('orders.${order.id}'),
      onTap: () => Navigator.of(context).push(OrderDetailScreen.route(order.id)),
      child: Padding(
        padding: const EdgeInsetsDirectional.all(AppSpacing.md),
        child: Row(
          children: [
            ClipRRect(
              borderRadius: AppRadius.md,
              child: ColoredBox(
                color: k.soft,
                child: SizedBox.square(dimension: 56, child: order.imageUrl == null ? null : NetImage(order.imageUrl)),
              ),
            ),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text.rich(
                    TextSpan(
                      text: order.firstTitle ?? t.linkOrderTitle(orderRef(order.id)),
                      children: [
                        if (order.moreLines > 0)
                          TextSpan(
                            text: ' +${order.moreLines}',
                            style: type.body(size: 13, color: k.muted),
                          ),
                      ],
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: type.body(size: 14, weight: FontWeight.w600),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    [
                      '#${orderRef(order.id)}',
                      if (placed != null) DateFormat.yMMMd(lang).format(placed.toLocal()),
                      t.orderItems(order.itemCount),
                    ].join(' · '),
                    style: type.body(size: 13, color: k.muted),
                  ),
                ],
              ),
            ),
            const SizedBox(width: AppSpacing.sm),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                PriceText(order.total),
                const SizedBox(height: 4),
                OrderStatusChip(status: order.status),
                if (order.hold) KPill(t.ordersStored, tone: PillTone.warn),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// One order: status, consolidation progress (GRP group), parcel tracking, payment and returns.
class OrderDetailScreen extends StatelessWidget {
  const OrderDetailScreen({super.key, required this.orderId});
  final String orderId;

  static Route<void> route(String orderId) => MaterialPageRoute<void>(
    settings: const RouteSettings(name: '/order'),
    builder: (_) => OrderDetailScreen(orderId: orderId),
  );

  @override
  Widget build(BuildContext context) => StorePage(
    child: SignInGate(child: _OrderDetail(orderId: orderId)),
  );
}

class _OrderDetail extends ConsumerStatefulWidget {
  const _OrderDetail({required this.orderId});
  final String orderId;

  @override
  ConsumerState<_OrderDetail> createState() => _OrderDetailState();
}

class _OrderDetailState extends ConsumerState<_OrderDetail> {
  /// Reused for every "Pay now" tap on this page: the backend returns the same payment, never a second charge.
  final _payKey = const Uuid().v4();
  bool _paying = false;

  Future<void> _pay() async {
    final t = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    setState(() => _paying = true);
    try {
      final outcome = await ref.read(payOrderServiceProvider).pay(widget.orderId, attemptKey: _payKey);
      final text = switch (outcome) {
        Paid() => t.checkoutPaid,
        PayProcessing() => t.checkoutProcessing,
        PayCancelled() => null,
        PayUnavailable() => t.checkoutUnavailable,
        PayFailed(:final message) => (message ?? '').isNotEmpty ? message : t.checkoutFailed,
      };
      if (text != null) messenger.showSnackBar(SnackBar(content: Text(text)));
      ref.invalidate(orderTrackingProvider(widget.orderId));
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(errorText(t, e))));
    } finally {
      if (mounted) setState(() => _paying = false);
    }
  }

  /// The website's page head: "← Orders", "Order REF" and the status pill.
  Widget _head(BuildContext context, {String? status}) {
    final t = AppLocalizations.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        KBackLink(label: t.ordersTitle, onTap: () => Navigator.of(context).maybePop()),
        const SizedBox(height: 6),
        Row(
          children: [
            Expanded(child: Text(t.linkOrderTitle(orderRef(widget.orderId)), style: KinanType.of(context).h1)),
            if (status != null) OrderStatusChip(status: status),
          ],
        ),
      ],
    );
  }

  Widget _withHead(BuildContext context, Widget body) => Column(
    children: [
      Padding(padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, AppSpacing.page, AppSpacing.page, 0), child: _head(context)),
      Expanded(child: body),
    ],
  );

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final theme = Theme.of(context);
    return ref
        .watch(orderTrackingProvider(widget.orderId))
        .when(
          loading: () => _withHead(context, const LoadingView()),
          error: (e, _) => _withHead(context, ErrorView(error: e, onRetry: () => ref.invalidate(orderTrackingProvider(widget.orderId)))),
          data: (o) => RefreshIndicator(
            onRefresh: () => ref.refresh(orderTrackingProvider(widget.orderId).future),
            child: ListView(
              padding: const EdgeInsetsDirectional.all(AppSpacing.page),
              children: [
                _head(context, status: o.status),
                if (routeProgress(o.status) != null) ...[
                  const SizedBox(height: AppSpacing.md),
                  _RouteHeader(orderId: widget.orderId, tracking: o),
                  const SizedBox(height: AppSpacing.md),
                  KPanel(
                    key: const Key('order.steps'),
                    padding: const EdgeInsetsDirectional.symmetric(horizontal: 8, vertical: 14),
                    child: KStepIndicator(
                      steps: [t.journeyPaid, t.statusProcessing, t.statusShipped, t.statusDelivered],
                      currentIndex: orderStepIndex(o.status),
                    ),
                  ),
                ],
                const SizedBox(height: AppSpacing.md),
                Row(
                  children: [
                    const Spacer(),
                    // The route header already shows the window in its pill.
                    if (o.window != null && routeProgress(o.status) == null)
                      Text(
                        o.window!.unit == DayUnit.businessDays
                            ? t.deliveryBusinessDays(o.window!.minDays, o.window!.maxDays)
                            : t.deliveryCalendarDays(o.window!.minDays, o.window!.maxDays),
                        style: theme.textTheme.bodySmall,
                      ),
                  ],
                ),
                if (o.status == 'pending_payment') ...[
                  const SizedBox(height: AppSpacing.lg),
                  KPanel(
                    child: Row(
                      children: [
                        Expanded(child: Text(t.ordAwaitingPayment)),
                        KButton(key: const Key('order.pay'), label: t.orderPayNow, busy: _paying, onPressed: _paying ? null : _pay),
                      ],
                    ),
                  ),
                ],
                if (o.consolidation != null) ...[const SizedBox(height: AppSpacing.lg), ConsolidationCard(progress: o.consolidation!)],
                const SizedBox(height: AppSpacing.lg),
                Text(t.orderShipments, style: theme.textTheme.titleMedium),
                const SizedBox(height: AppSpacing.sm),
                if (o.shipments.isEmpty)
                  Text(t.orderNoTrackingYet, style: theme.textTheme.bodyMedium)
                else
                  for (final s in o.shipments) ...[_ShipmentCard(shipment: s), const SizedBox(height: AppSpacing.md)],
                const SizedBox(height: AppSpacing.lg),
                _OrderContents(orderId: widget.orderId),
                if (o.status == 'delivered' || o.status == 'shipped') ...[
                  const SizedBox(height: AppSpacing.lg),
                  OutlinedButton.icon(
                    key: const Key('order.return'),
                    icon: const Icon(Icons.assignment_return_outlined),
                    label: Text(t.orderReturn),
                    onPressed: () => Navigator.of(context).push(ReturnRequestScreen.route(widget.orderId)),
                  ),
                ],
              ],
            ),
          ),
        );
  }
}

/// Consolidation progress of the order's group (`GRP-…`): parcels arriving at the hub, repacked into one, dispatched.
class ConsolidationCard extends StatelessWidget {
  const ConsolidationCard({super.key, required this.progress});
  final ConsolidationProgress progress;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final stage = switch (progress.status) {
      ConsolidationStatus.collecting || ConsolidationStatus.unknown => t.consCollecting,
      ConsolidationStatus.waitingParcels => t.consWaiting,
      ConsolidationStatus.readyForRepack => t.consReady,
      ConsolidationStatus.dispatched => t.consDispatched,
      ConsolidationStatus.onHold => t.consOnHold,
    };
    return Card(
      key: const Key('order.consolidation'),
      child: Padding(
        padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.inventory_2_outlined, color: AppColors.emerald),
                const SizedBox(width: AppSpacing.sm),
                Expanded(child: Text(t.orderConsolidationTitle, style: theme.textTheme.titleSmall)),
                Text(progress.groupCode, textDirection: TextDirection.ltr, style: theme.textTheme.labelMedium),
              ],
            ),
            const SizedBox(height: AppSpacing.md),
            LinearProgressIndicator(value: progress.fraction, minHeight: 6, borderRadius: BorderRadius.circular(3)),
            const SizedBox(height: AppSpacing.sm),
            Text(stage, style: theme.textTheme.bodyMedium),
            if (progress.parcelsExpected > 0)
              Text(t.orderParcelsArrived(progress.parcelsArrived, progress.parcelsExpected), style: theme.textTheme.bodySmall),
          ],
        ),
      ),
    );
  }
}

/// Step of the four-step bar (confirmed → prepared → on its way → delivered) for a backend status.
int orderStepIndex(String status) => switch (status) {
  'procuring' || 'awaiting_parcels' || 'ready_to_ship' => 1,
  'shipped' => 2,
  'delivered' => 3,
  _ => 0,
};

/// How far along an order is (0–1) by backend status, for the route header and progress bars; null before payment
/// and once an order has ended (no route is drawn then).
double? routeProgress(String status) => switch (status) {
  'paid' => .08,
  'procuring' => .2,
  'awaiting_parcels' => .35,
  'ready_to_ship' => .5,
  'shipped' => .75,
  'delivered' => 1,
  _ => null,
};

/// Route from the warehouse (or the seller, for orders shipped directly) to the delivery city, with the delivery
/// window in the marigold pill. Drawn, not a live map: the app reads no location and the position is the order's
/// stage, not a GPS fix.
class _RouteHeader extends ConsumerWidget {
  const _RouteHeader({required this.orderId, required this.tracking});
  final String orderId;
  final OrderTracking tracking;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final detail = ref.watch(orderDetailProvider(orderId)).value;
    final w = tracking.window;
    final eta = tracking.status == 'delivered' || w == null
        ? orderStatusText(t, tracking.status)
        : w.unit == DayUnit.businessDays
        ? t.deliveryBusinessDays(w.minDays, w.maxDays)
        : t.deliveryCalendarDays(w.minDays, w.maxDays);
    final city = detail?.address?.city.trim() ?? '';
    return ClipRRect(
      key: const Key('order.route'),
      borderRadius: AppRadius.lg,
      child: TrackingRouteHeader(
        height: 190,
        fromLabel: detail?.allDirect == true ? t.trackFromSeller : t.trackFromWarehouse,
        toLabel: city.isEmpty ? t.trackToYou : city,
        etaLabel: eta,
        progress: routeProgress(tracking.status) ?? 0,
      ),
    );
  }
}

class _ShipmentCard extends StatelessWidget {
  const _ShipmentCard({required this.shipment});
  final Shipment shipment;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final number = shipment.trackingNumber;
    return KPanel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.local_shipping_outlined, color: k.jade, size: 22),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if ((shipment.carrierName ?? '').isNotEmpty)
                      Text(shipment.carrierName!, style: type.body(size: 14, weight: FontWeight.w700, height: 1.3)),
                    Text(
                      number,
                      textDirection: TextDirection.ltr,
                      style: type.body(size: 12.5, color: k.muted, height: 1.3),
                    ),
                  ],
                ),
              ),
              if (number.isNotEmpty)
                IconButton(
                  key: const Key('order.copyTracking'),
                  tooltip: t.trackCopy,
                  icon: Icon(Icons.copy_rounded, size: 20, color: k.ink2),
                  onPressed: () async {
                    await Clipboard.setData(ClipboardData(text: number));
                    if (context.mounted) showKToast(context, t.trackCopied);
                  },
                ),
            ],
          ),
          if (shipment.events.isNotEmpty) ...[
            Divider(height: AppSpacing.xl, color: k.line),
            TrackingTimelineCard(
              showAllLabel: t.trackShowAll,
              showLessLabel: t.trackShowLess,
              entries: [
                for (final e in shipment.events)
                  TimelineEntry(
                    title: e.text,
                    time: e.at == null ? null : DateFormat.MMMd(lang).add_Hm().format(e.at!.toLocal()),
                    detail: e.place,
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// What was bought (the website's order page: line list, totals, delivery address, "Cancel order").
class _OrderContents extends ConsumerStatefulWidget {
  const _OrderContents({required this.orderId});
  final String orderId;

  @override
  ConsumerState<_OrderContents> createState() => _OrderContentsState();
}

class _OrderContentsState extends ConsumerState<_OrderContents> {
  bool _cancelling = false;

  Future<void> _cancel() async {
    final t = AppLocalizations.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        content: Text(t.ordCancelConfirm),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t.ordKeep)),
          TextButton(key: const Key('order.cancel.confirm'), onPressed: () => Navigator.pop(c, true), child: Text(t.ordCancel)),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => _cancelling = true);
    try {
      // Never repeated automatically: one tap, one request.
      await ref.read(ordersRepositoryProvider).cancel(widget.orderId);
      if (!mounted) return;
      showKToast(context, t.ordCancelled);
      ref
        ..invalidate(orderDetailProvider(widget.orderId))
        ..invalidate(orderTrackingProvider(widget.orderId))
        ..invalidate(ordersListProvider);
    } catch (e) {
      if (mounted) showKToast(context, errorText(t, e));
    } finally {
      if (mounted) setState(() => _cancelling = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final detail = ref.watch(orderDetailProvider(widget.orderId)).value;
    if (detail == null) return const SizedBox.shrink();
    Widget row(String label, Money value, {bool strong = false, Key? key}) => Padding(
      padding: const EdgeInsetsDirectional.symmetric(vertical: 3),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: type.body(size: strong ? 16 : 14, weight: strong ? FontWeight.w700 : FontWeight.w400),
            ),
          ),
          Text(
            key: key,
            formatMoney(value),
            style: type.body(size: strong ? 16 : 14, weight: strong ? FontWeight.w700 : FontWeight.w400),
          ),
        ],
      ),
    );
    final a = detail.address;
    return Column(
      key: const Key('order.contents'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        OrderSections(order: detail),
        if (detail.placedAt != null)
          Text(t.ordPlaced(DateFormat.yMMMd(lang).add_Hm().format(detail.placedAt!.toLocal())), style: type.body(size: 14, color: k.muted)),
        const SizedBox(height: AppSpacing.md),
        KPanel(
          child: Column(
            children: [
              for (final (i, l) in detail.lines.indexed) ...[
                if (i > 0) Divider(height: AppSpacing.lg, color: k.line),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    ClipRRect(
                      borderRadius: AppRadius.md,
                      child: ColoredBox(
                        color: k.soft,
                        child: SizedBox.square(dimension: 56, child: l.imageUrl == null ? null : NetImage(l.imageUrl)),
                      ),
                    ),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(l.title, style: type.body(size: 14, weight: FontWeight.w600)),
                          Text(
                            [if (l.option != null) l.option!, '${l.qty} × ${formatMoney(l.price)}'].join(' · '),
                            style: type.body(size: 13, color: k.muted),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Text(formatMoney(l.price.times(l.qty)), style: type.body(size: 14, weight: FontWeight.w600)),
                  ],
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        KPanel(
          child: Column(
            children: [
              row(t.cartSubtotal, detail.subtotal),
              row(t.cartShippingLabel, detail.shippingFee),
              if (detail.discount.minor != 0)
                row([t.ordDiscount, ?detail.couponCode].join(' '), Money(-detail.discount.minor.abs(), detail.discount.currency)),
              Divider(color: k.line),
              row(t.cartTotal, detail.total, strong: true, key: const Key('order.total')),
            ],
          ),
        ),
        if (a != null) ...[
          const SizedBox(height: AppSpacing.md),
          KPanel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(t.ordDeliveryAddress, style: type.h3),
                const SizedBox(height: AppSpacing.sm),
                Text(
                  [
                    a.name,
                    [a.line1, ?a.line2].join(', '),
                    [a.city, ?a.postalCode].join(' '),
                    a.country,
                    ?a.phone,
                  ].join('\n'),
                  style: type.body(size: 14),
                ),
              ],
            ),
          ),
        ],
        OrderSections(order: detail, afterLines: true),
        if (detail.cancellable) ...[
          const SizedBox(height: AppSpacing.md),
          KButton(
            key: const Key('order.cancel'),
            label: t.ordCancel,
            variant: KButtonVariant.danger,
            block: true,
            busy: _cancelling,
            onPressed: _cancelling ? null : _cancel,
          ),
        ],
      ],
    );
  }
}
