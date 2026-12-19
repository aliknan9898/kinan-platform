// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../core/ui/site_links.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/di/providers.dart';
import 'data/order_tracking_repository_impl.dart';
import 'data/orders_repository_impl.dart';
import 'domain/order_summary.dart';
import 'domain/order_tracking.dart';

/// Public providers of the orders / tracking feature.

export 'presentation/guest_tracking.dart';
export 'presentation/orders_screens.dart'
    show
        OrderDetailScreen,
        OrdersScreen,
        ShipMode,
        addDeliveryDays,
        flagOf,
        latinDigits,
        shipModeOf,
        leadShipment,
        orderRef,
        orderStatusText,
        orderStepIndex,
        routeProgress,
        trackStageText;

final orderTrackingRepositoryProvider = Provider<OrderTrackingRepository>(
  (ref) => OrderTrackingRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

final ordersRepositoryProvider = Provider<OrdersRepository>((ref) => OrdersRepositoryImpl(ref.watch(kinanApiClientProvider)));

/// The signed-in customer's orders, newest first. Re-read when the screen opens again (autoDispose).
final ordersListProvider = FutureProvider.autoDispose<List<OrderSummary>>((ref) => ref.watch(ordersRepositoryProvider).list());

/// Live tracking of one order (status, consolidation group, parcels and their events).
final orderTrackingProvider = FutureProvider.autoDispose.family<OrderTracking, String>(
  (ref, orderId) => ref.watch(orderTrackingRepositoryProvider).tracking(orderId),
);

/// The order as bought: lines, amounts and delivery address.
final orderDetailProvider = FutureProvider.autoDispose.family<OrderDetail, String>(
  (ref, id) => ref.watch(ordersRepositoryProvider).detail(id),
);

final orderActionsProvider = Provider<OrderActions>(
  (ref) => OrderActionsImpl(ref.watch(kinanApiClientProvider), ref.watch(siteOriginProvider)),
);
final conversationProvider = FutureProvider.autoDispose.family<Conversation, String>(
  (ref, id) => ref.watch(orderActionsProvider).messages(id),
);
final reviewedProvider = FutureProvider.autoDispose.family<Set<String>, String>((ref, id) => ref.watch(orderActionsProvider).reviewed(id));
final inspectionProvider = FutureProvider.autoDispose.family<List<int>, (String, int, int)>(
  (ref, p) => ref.watch(orderActionsProvider).photo(p.$1, p.$2, p.$3),
);
final guestTrackingProvider = Provider<GuestTrackingRepository>((ref) => GuestTrackingImpl(ref.watch(kinanApiClientProvider)));
