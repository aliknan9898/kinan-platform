// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';

import 'data/orders_repository_impl.dart';
import 'domain/orders.dart';

export 'domain/orders.dart';

final ordersRepositoryProvider = Provider<OrdersRepository>((ref) => OrdersRepositoryImpl(ref.watch(apiClientProvider)));

/// The selected status filter ('' = all).
final orderFilterProvider = NotifierProvider.autoDispose<OrderFilter, String>(OrderFilter.new);

class OrderFilter extends Notifier<String> {
  @override
  String build() => '';
  void set(String v) => state = v;
}

final ordersProvider = FutureProvider.autoDispose<List<OrderRow>>(
  (ref) => ref.watch(ordersRepositoryProvider).list(status: ref.watch(orderFilterProvider)),
);
final orderDetailProvider = FutureProvider.autoDispose.family<OrderDetail, String>(
  (ref, id) => ref.watch(ordersRepositoryProvider).detail(id),
);
