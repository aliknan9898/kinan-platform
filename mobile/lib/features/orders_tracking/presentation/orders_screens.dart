// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';
import 'package:uuid/uuid.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/auth_module.dart';
import '../../cart_checkout/cart_module.dart';
import '../../cart_checkout/domain/delivery_estimate.dart';
import '../../cart_checkout/domain/payment.dart';
import '../../rma_returns/rma_module.dart';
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

class OrderStatusChip extends StatelessWidget {
  const OrderStatusChip({super.key, required this.status});
  final String status;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (status) {
      'delivered' => (AppColors.emerald50, AppColors.emerald800),
      'cancelled' || 'refunded' || 'attention' => (AppColors.errorBackground, AppColors.error),
      _ => (AppColors.background, AppColors.navy),
    };
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.sm, vertical: 2),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: AppColors.border),
      ),
      child: Text(
        orderStatusText(AppLocalizations.of(context), status),
        style: Theme.of(context).textTheme.labelSmall?.copyWith(color: fg, fontWeight: FontWeight.w600),
      ),
    );
  }
}

/// The signed-in customer's orders (guests see the sign-in panel).
class OrdersScreen extends StatelessWidget {
  const OrdersScreen({super.key});

  static Route<void> route() => MaterialPageRoute<void>(
    settings: const RouteSettings(name: '/orders'),
    builder: (_) => const OrdersScreen(),
  );

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(AppLocalizations.of(context).ordersTitle)),
    body: const SignInGate(child: _OrdersList()),
  );
}

class _OrdersList extends ConsumerWidget {
  const _OrdersList();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    return ref
        .watch(ordersListProvider)
        .when(
          loading: () => const LoadingView(),
          error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(ordersListProvider)),
          data: (orders) => orders.isEmpty
              ? MessageView(key: const Key('orders.empty'), icon: Icons.receipt_long_outlined, message: t.ordersEmpty)
              : RefreshIndicator(
                  onRefresh: () => ref.refresh(ordersListProvider.future),
                  child: ListView.separated(
                    padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
                    itemCount: orders.length,
                    separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.md),
                    itemBuilder: (context, i) => _OrderTile(order: orders[i], lang: lang),
                  ),
                ),
        );
  }
}

class _OrderTile extends StatelessWidget {
  const _OrderTile({required this.order, required this.lang});
  final OrderSummary order;
  final String lang;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final placed = order.placedAt;
    return Card(
      child: InkWell(
        key: Key('orders.${order.id}'),
        onTap: () => Navigator.of(context).push(OrderDetailScreen.route(order.id)),
        child: Padding(
          padding: const EdgeInsetsDirectional.all(AppSpacing.md),
          child: Row(
            children: [
              ClipRRect(
                borderRadius: AppRadius.control,
                child: SizedBox.square(dimension: 64, child: NetImage(order.imageUrl)),
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(order.firstTitle ?? t.linkOrderTitle(order.id), maxLines: 1, overflow: TextOverflow.ellipsis),
                    Text(
                      [if (placed != null) DateFormat.yMMMd(lang).format(placed.toLocal()), t.orderItems(order.itemCount)].join(' · '),
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    OrderStatusChip(status: order.status),
                  ],
                ),
              ),
              PriceText(order.total),
            ],
          ),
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
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(AppLocalizations.of(context).linkOrderTitle(orderId))),
    body: SignInGate(child: _OrderDetail(orderId: orderId)),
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

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final theme = Theme.of(context);
    return ref
        .watch(orderTrackingProvider(widget.orderId))
        .when(
          loading: () => const LoadingView(),
          error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(orderTrackingProvider(widget.orderId))),
          data: (o) => RefreshIndicator(
            onRefresh: () => ref.refresh(orderTrackingProvider(widget.orderId).future),
            child: ListView(
              padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
              children: [
                Row(
                  children: [
                    Expanded(child: OrderStatusChip(status: o.status)),
                    if (o.window != null)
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
                  FilledButton(key: const Key('order.pay'), onPressed: _paying ? null : _pay, child: Text(t.orderPayNow)),
                ],
                if (o.consolidation != null) ...[const SizedBox(height: AppSpacing.lg), ConsolidationCard(progress: o.consolidation!)],
                const SizedBox(height: AppSpacing.lg),
                Text(t.orderShipments, style: theme.textTheme.titleMedium),
                const SizedBox(height: AppSpacing.sm),
                if (o.shipments.isEmpty)
                  Text(t.orderNoTrackingYet, style: theme.textTheme.bodyMedium)
                else
                  for (final s in o.shipments) ...[_ShipmentCard(shipment: s), const SizedBox(height: AppSpacing.md)],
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

class _ShipmentCard extends StatelessWidget {
  const _ShipmentCard({required this.shipment});
  final Shipment shipment;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    return Card(
      child: Padding(
        padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              [shipment.carrierName ?? '', shipment.trackingNumber].where((s) => s.isNotEmpty).join(' · '),
              textDirection: TextDirection.ltr,
              style: theme.textTheme.titleSmall,
            ),
            for (final e in shipment.events.take(5)) ...[
              const SizedBox(height: AppSpacing.sm),
              Text(e.text, style: theme.textTheme.bodyMedium),
              if (e.at != null || (e.place ?? '').isNotEmpty)
                Text(
                  [
                    if (e.at != null) DateFormat.yMMMd(lang).add_Hm().format(e.at!.toLocal()),
                    e.place ?? '',
                  ].where((s) => s.isNotEmpty).join(' · '),
                  style: theme.textTheme.bodySmall,
                ),
            ],
          ],
        ),
      ),
    );
  }
}
