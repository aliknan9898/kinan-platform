// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'order_sections.dart';

import 'package:flutter/services.dart' show Clipboard, ClipboardData;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat, NumberFormat;
import 'package:kinan_core/core/ui/k_step_indicator.dart';
import 'package:kinan_core/core/ui/tracking_map_card.dart';
import 'package:kinan_core/core/ui/tracking_route_header.dart';
import 'package:kinan_core/core/ui/tracking_timeline_card.dart';
import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';
import 'package:uuid/uuid.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/shell_tab.dart';
import '../../catalog/catalog_module.dart' show StorePage, catalogOriginProvider;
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

  /// Bottom-of-page targets for the "details" and "support" buttons.
  final _contentsKey = GlobalKey();
  final _helpKey = GlobalKey();

  void _reveal(GlobalKey key) {
    final target = key.currentContext;
    if (target != null) Scrollable.ensureVisible(target, duration: const Duration(milliseconds: 350), alignment: .05);
  }

  /// Back, "Order tracking", "Order #REF • KINAN Shop" and share.
  Widget _head(BuildContext context, {OrderTracking? tracking}) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final ref = orderRef(widget.orderId);
    return Row(
      children: [
        IconButton(
          key: const Key('order.back'),
          tooltip: t.ordersTitle,
          icon: Icon(Icons.arrow_back_rounded, color: k.ink),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        const SizedBox(width: 4),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(t.trackTitle, style: type.h2),
              // The reference is isolated left-to-right so "#" stays in front of it in Arabic.
              Text(t.trackSubtitle('\u2066#$ref\u2069'), style: type.body(size: 12.5, color: k.muted, height: 1.4)),
            ],
          ),
        ),
        IconButton(
          key: const Key('order.share'),
          tooltip: t.trackShare,
          icon: Icon(Icons.share_outlined, color: k.ink),
          onPressed: () {
            final box = context.findRenderObject() as RenderBox?;
            final link = this.ref.read(catalogOriginProvider).resolve('/orders/${widget.orderId}');
            final parcels = [
              for (final s in tracking?.shipments ?? const <Shipment>[])
                if (s.trackingNumber.isNotEmpty) [?s.carrierName, s.trackingNumber].join(' '),
            ];
            SharePlus.instance.share(
              ShareParams(
                text: [t.trackShareText(ref), ...parcels, '$link'].join('\n'),
                sharePositionOrigin: box == null ? null : box.localToGlobal(Offset.zero) & box.size,
              ),
            );
          },
        ),
      ],
    );
  }

  Widget _withHead(BuildContext context, Widget body) => Column(
    children: [
      Padding(padding: const EdgeInsetsDirectional.fromSTEB(4, AppSpacing.md, 4, 0), child: _head(context)),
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
          data: (o) {
            final lead = leadShipment(o.shipments);
            final progress = routeProgress(o.status, stage: lead?.stage);
            return RefreshIndicator(
              onRefresh: () => ref.refresh(orderTrackingProvider(widget.orderId).future),
              child: ListView(
                // Built ahead so the "details" / "support" buttons can scroll to sections further down.
                scrollCacheExtent: const ScrollCacheExtent.pixels(6000),
                padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, AppSpacing.sm, AppSpacing.page, AppSpacing.page),
                children: [
                  _head(context, tracking: o),
                  const SizedBox(height: AppSpacing.sm),
                  if (progress != null) ...[
                    _RouteCard(orderId: widget.orderId, tracking: o, lead: lead, progress: progress),
                    const SizedBox(height: AppSpacing.md),
                    _EtaCard(orderId: widget.orderId, tracking: o, lead: lead),
                    const SizedBox(height: AppSpacing.md),
                    KPanel(
                      key: const Key('order.steps'),
                      padding: const EdgeInsetsDirectional.symmetric(horizontal: 6, vertical: 14),
                      child: Builder(
                        builder: (context) {
                          final direct = ref.watch(orderDetailProvider(widget.orderId)).value?.allDirect ?? false;
                          final air = shipModeOf(lead?.carrierName) != ShipMode.other;
                          return KStepIndicator(
                            accentCurrent: true,
                            icons: [
                              Icons.receipt_long_outlined,
                              Icons.warehouse_outlined,
                              air ? Icons.flight_rounded : Icons.local_shipping_outlined,
                              Icons.account_balance_outlined,
                              Icons.inventory_2_outlined,
                            ],
                            steps: [
                              t.trackStepOrdered,
                              direct ? t.statusProcessing : t.trackStepWarehouse,
                              air ? t.trackStepInFlight : t.statusShipped,
                              t.trackStepCustoms,
                              t.trackStepDelivery,
                            ],
                            currentIndex: orderStepIndex(o.status, stage: lead?.stage),
                          );
                        },
                      ),
                    ),
                  ] else ...[
                    Row(
                      children: [
                        OrderStatusChip(status: o.status),
                        const Spacer(),
                        if (o.window != null)
                          Text(
                            o.window!.unit == DayUnit.businessDays
                                ? t.deliveryBusinessDays(o.window!.minDays, o.window!.maxDays)
                                : t.deliveryCalendarDays(o.window!.minDays, o.window!.maxDays),
                            style: theme.textTheme.bodySmall,
                          ),
                      ],
                    ),
                  ],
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
                  if (o.consolidation != null) ...[const SizedBox(height: AppSpacing.md), ConsolidationCard(progress: o.consolidation!)],
                  const SizedBox(height: AppSpacing.md),
                  if (o.shipments.isEmpty)
                    _UpdatesCard(shipment: null, title: t.trackUpdatesTitle)
                  else
                    for (final (i, s) in o.shipments.indexed) ...[
                      if (i > 0) const SizedBox(height: AppSpacing.md),
                      _UpdatesCard(shipment: s, title: t.trackUpdatesTitle),
                    ],
                  const SizedBox(height: AppSpacing.lg),
                  KButton(key: const Key('order.details'), block: true, label: t.trackDetails, onPressed: () => _reveal(_contentsKey)),
                  const SizedBox(height: AppSpacing.sm),
                  KButton(
                    key: const Key('order.support'),
                    block: true,
                    variant: KButtonVariant.ghost,
                    label: t.trackSupport,
                    onPressed: () => _reveal(_helpKey),
                  ),
                  const SizedBox(height: AppSpacing.xl),
                  KeyedSubtree(
                    key: _contentsKey,
                    child: _OrderContents(orderId: widget.orderId, helpKey: _helpKey),
                  ),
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
            );
          },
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

/// The parcel the tracking screen follows: the KINAN warehouse box first (it carries most of the order), else the
/// first parcel with a recognised milestone, else the first parcel.
Shipment? leadShipment(List<Shipment> shipments) {
  if (shipments.isEmpty) return null;
  for (final s in shipments) {
    if (s.source != ShipmentSource.direct) return s;
  }
  return shipments.firstWhere((s) => (s.stage ?? 0) > 0, orElse: () => shipments.first);
}

/// Step of the five-step bar (confirmed → warehouse → on its way → customs → delivered) for a backend status and
/// the lead parcel's carrier milestone ([Shipment.stage]); 5 once delivered (every step complete).
int orderStepIndex(String status, {int? stage}) {
  if (status == 'delivered' || stage == 12) return 5;
  return switch (status) {
    'procuring' || 'awaiting_parcels' || 'ready_to_ship' => 1,
    'shipped' => switch (stage) {
      10 || 11 => 4,
      6 || 7 || 8 || 9 => 3,
      _ => 2,
    },
    _ => 0,
  };
}

/// How far along an order is (0–1) by backend status and, once shipped, the lead parcel's milestone, for the map
/// and progress bars; null before payment and once an order has ended (no route is drawn then).
double? routeProgress(String status, {int? stage}) => switch (status) {
  'paid' => .08,
  'procuring' => .2,
  'awaiting_parcels' => .35,
  'ready_to_ship' => .5,
  'shipped' => switch (stage) {
    12 => 1,
    10 || 11 => .92,
    6 || 7 || 8 || 9 => .82,
    5 => .7,
    _ => .6,
  },
  'delivered' => 1,
  _ => null,
};

/// How a parcel travels, judged from its carrier: express couriers and postal EMS / ePacket fly; for the others the
/// tracking API does not say, so the screen claims nothing.
enum ShipMode { expressAir, airMail, other }

ShipMode shipModeOf(String? carrier) {
  final c = (carrier ?? '').toLowerCase();
  if (RegExp(r'dhl|aramex|fedex|\bups\b|smsa').hasMatch(c)) return ShipMode.expressAir;
  if (RegExp(r'\bems\b|china ?post|\beub\b|epacket').hasMatch(c)) return ShipMode.airMail;
  return ShipMode.other;
}

/// Customer wording of where the order is: the carrier milestone once shipped, else the order status. [air]: the
/// parcel flies, so "left the origin country" reads as air transit ([onBoard]: the shorter "on the flight").
String trackStageText(AppLocalizations t, String status, int? stage, {bool air = false, bool onBoard = false}) {
  if (status == 'delivered' || stage == 12) return t.statusDelivered;
  if (status != 'shipped') return orderStatusText(t, status);
  return switch (stage) {
    1 || 4 => t.trackStageLeftWarehouse,
    5 when air => onBoard ? t.trackStageInFlight : t.trackStageAirTransit,
    5 => t.trackStageDeparted,
    6 || 9 => t.trackStageArrived,
    7 => t.trackStageCustoms,
    8 => t.trackStageCleared,
    10 => t.trackStageOut,
    11 => t.trackStagePickup,
    13 || 14 || 90 => t.statusAttention,
    _ => t.statusShipped,
  };
}

/// Western digits in dates and times, as in the design (Arabic dates otherwise use Arabic-Indic digits).
String latinDigits(String s) => s.replaceAllMapped(RegExp('[\u0660-\u0669\u06F0-\u06F9]'), (m) {
  final c = m[0]!.codeUnitAt(0);
  return String.fromCharCode(0x30 + (c >= 0x06F0 ? c - 0x06F0 : c - 0x0660));
});

/// Regional-indicator flag of an ISO 3166-1 alpha-2 code; empty for anything else.
String flagOf(String? iso2) {
  final c = (iso2 ?? '').trim().toUpperCase();
  if (!RegExp(r'^[A-Z]{2}$').hasMatch(c)) return '';
  return String.fromCharCodes(c.codeUnits.map((u) => 0x1F1E6 + u - 0x41));
}

/// The day [days] (business or calendar) after [from].
DateTime addDeliveryDays(DateTime from, int days, DayUnit unit) {
  var d = DateTime(from.year, from.month, from.day);
  if (unit != DayUnit.businessDays) return d.add(Duration(days: days));
  var left = days;
  while (left > 0) {
    d = d.add(const Duration(days: 1));
    if (d.weekday != DateTime.saturday && d.weekday != DateTime.sunday) left--;
  }
  return d;
}

/// The KINAN warehouse that consolidates and ships orders (customs origin CN, `src/services/couriers.js`).
const _warehouse = GeoPoint(23.1, 113.3);

/// Map from the warehouse to the delivery country, or the drawn route when either end has no known place (orders
/// shipped directly by their seller, addresses without a country code). The position is the order's stage reported
/// by the backend, not a GPS fix: the app reads no location.
class _RouteCard extends ConsumerWidget {
  const _RouteCard({required this.orderId, required this.tracking, required this.lead, required this.progress});
  final String orderId;
  final OrderTracking tracking;
  final Shipment? lead;
  final double progress;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final detail = ref.watch(orderDetailProvider(orderId)).value;
    final address = detail?.address;
    final code = (address?.countryCode ?? ((address?.country.trim().length ?? 0) == 2 ? address!.country : '')).toUpperCase();
    final destination = GeoPoint.ofCountry(code);
    final direct = lead == null ? (detail?.allDirect ?? false) : lead!.source == ShipmentSource.direct;
    final city = address?.city.trim() ?? '';
    final names = shippingCountries[code];
    final country = names == null
        ? ((address?.country.trim().length ?? 0) > 2 ? address!.country.trim() : '')
        : (lang == 'ar' ? names.$2 : names.$1);
    final place = city.isNotEmpty && country.isNotEmpty ? t.trackPlace(city, country) : (city.isNotEmpty ? city : country);
    final mode = shipModeOf(lead?.carrierName);
    final air = mode != ShipMode.other;
    final status = trackStageText(t, tracking.status, lead?.stage, air: air);
    final modeLabel = switch (mode) {
      ShipMode.expressAir => t.trackModeExpressAir,
      ShipMode.airMail => t.trackModeAirMail,
      ShipMode.other => (lead?.carrierName ?? '').isEmpty ? t.trackModeInternational : lead!.carrierName!,
    };
    return ClipRRect(
      key: const Key('order.route'),
      borderRadius: AppRadius.lg,
      child: destination != null && !direct && detail != null
          ? TrackingMapCard(
              key: const Key('order.map'),
              height: 240,
              origin: _warehouse,
              destination: destination,
              originLabel: '${t.trackOriginChina} ${flagOf('CN')}',
              destinationLabel: place.isEmpty ? t.trackToYou : '$place ${flagOf(code)}',
              statusLabel: status,
              chipLabel: lead == null ? null : t.trackLiveChip(modeLabel),
              vehicleIcon: air ? Icons.flight_rounded : Icons.local_shipping_rounded,
              orientVehicle: air,
              progress: progress,
            )
          : TrackingRouteHeader(
              height: 190,
              fromLabel: detail?.allDirect == true ? t.trackFromSeller : t.trackFromWarehouse,
              toLabel: city.isEmpty ? t.trackToYou : city,
              etaLabel: status,
              progress: progress,
            ),
    );
  }
}

/// "Estimated delivery": the last day of the delivery window counted from the order date, how the parcel travels and
/// its weight (once the warehouse weighed it), and where it is now.
class _EtaCard extends ConsumerWidget {
  const _EtaCard({required this.orderId, required this.tracking, required this.lead});
  final String orderId;
  final OrderTracking tracking;
  final Shipment? lead;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final detail = ref.watch(orderDetailProvider(orderId)).value;
    final placed = detail?.placedAt;
    final w = tracking.window;
    final delivered = tracking.status == 'delivered' || lead?.stage == 12;
    final String headline;
    if (delivered) {
      headline = t.trackDeliveredOn;
    } else if (w != null && placed != null) {
      headline = latinDigits(DateFormat.yMMMMEEEEd(lang).format(addDeliveryDays(placed.toLocal(), w.maxDays, w.unit)));
    } else if (w != null) {
      headline = w.unit == DayUnit.businessDays
          ? t.deliveryBusinessDays(w.minDays, w.maxDays)
          : t.deliveryCalendarDays(w.minDays, w.maxDays);
    } else {
      headline = orderStatusText(t, tracking.status);
    }
    final mode = shipModeOf(lead?.carrierName);
    final kg = detail?.weightKg;
    final how = switch (mode) {
      ShipMode.expressAir => t.trackModeExpressShort,
      ShipMode.airMail => t.trackModeAirMail,
      ShipMode.other => lead?.carrierName,
    };
    final sub = lead == null
        ? t.orderNoTrackingYet
        : [
            ?how,
            kg != null && kg > 0 ? t.trackWeight(latinDigits(NumberFormat.decimalPattern(lang).format(kg))) : lead!.trackingNumber,
          ].join(' • ');
    return KPanel(
      key: const Key('order.eta'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(t.trackEtaTitle, style: type.body(size: 12.5, color: k.muted, height: 1.4)),
              ),
              const SizedBox(width: AppSpacing.sm),
              Flexible(
                child: Container(
                  padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(color: k.jadeSoft, borderRadius: AppRadius.pill),
                  child: Text(
                    trackStageText(t, tracking.status, lead?.stage, air: mode != ShipMode.other, onBoard: true),
                    style: type.body(size: 12, weight: FontWeight.w700, color: k.jade, height: 1.3),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            headline,
            key: const Key('order.eta.date'),
            style: type.display(size: 20, color: k.ink),
          ),
          const SizedBox(height: 4),
          Text(
            sub,
            key: const Key('order.eta.sub'),
            style: type.body(size: 12.5, color: k.ink2, height: 1.4),
          ),
        ],
      ),
    );
  }
}

/// "Shipment updates" of one parcel: carrier, copyable tracking number and the carrier's scans, newest first.
class _UpdatesCard extends StatelessWidget {
  const _UpdatesCard({required this.shipment, required this.title});
  final Shipment? shipment;
  final String title;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final s = shipment;
    final number = s?.trackingNumber ?? '';
    return KPanel(
      key: s == null ? const Key('order.updates') : Key('order.updates.$number'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: Text(title, style: type.h3)),
              // The backend re-reads the carrier's scans when the page opens (`tracking.freshen`: at most 10 minutes old).
              if (s != null && s.events.isNotEmpty)
                Container(
                  key: const Key('order.live'),
                  padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(color: k.jadeSoft, borderRadius: AppRadius.pill),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 7,
                        height: 7,
                        decoration: BoxDecoration(shape: BoxShape.circle, color: k.jade),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        t.trackLive,
                        style: type.body(size: 11.5, weight: FontWeight.w700, color: k.jade, height: 1.3),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          if (s == null) ...[
            const SizedBox(height: AppSpacing.sm),
            Text(t.orderNoTrackingYet, style: type.body(size: 13.5, color: k.ink2, height: 1.45)),
          ] else ...[
            const SizedBox(height: 4),
            Row(
              children: [
                Icon(Icons.local_shipping_outlined, color: k.muted, size: 18),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    [?s.carrierName, number].join(' • '),
                    textDirection: TextDirection.ltr,
                    textAlign: TextAlign.start,
                    style: type.body(size: 12.5, color: k.muted, height: 1.3),
                  ),
                ),
                if (number.isNotEmpty)
                  IconButton(
                    key: const Key('order.copyTracking'),
                    tooltip: t.trackCopy,
                    icon: Icon(Icons.copy_rounded, size: 19, color: k.ink2),
                    onPressed: () async {
                      await Clipboard.setData(ClipboardData(text: number));
                      if (context.mounted) showKToast(context, t.trackCopied);
                    },
                  ),
              ],
            ),
            Divider(height: AppSpacing.lg, color: k.line),
            if (s.events.isEmpty)
              Text(t.trackNoUpdates, style: type.body(size: 13, color: k.muted, height: 1.45))
            else
              TrackingTimelineCard(
                showAllLabel: t.trackShowAll,
                showLessLabel: t.trackShowLess,
                entries: [
                  for (final e in s.events)
                    TimelineEntry(
                      title: e.text,
                      time: e.at == null
                          ? null
                          : latinDigits(
                              t.trackEventTime(DateFormat.MMMd(lang).format(e.at!.toLocal()), DateFormat.jm(lang).format(e.at!.toLocal())),
                            ),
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
  const _OrderContents({required this.orderId, this.helpKey});
  final String orderId;

  /// Marks the delivery-problem / messages section, the target of the "Contact support" button.
  final Key? helpKey;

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
        KeyedSubtree(
          key: widget.helpKey,
          child: OrderSections(order: detail, afterLines: true),
        ),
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
