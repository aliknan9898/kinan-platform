// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';

import 'data/seller_orders_repository_impl.dart';
import 'domain/seller_order.dart';
export 'presentation/order_card.dart' show SellerOrderCard;
export 'data/seller_orders_repository_impl.dart' show SellerOrdersRepositoryImpl, variantLabel;

final sellerOrdersRepositoryProvider = Provider<SellerOrdersRepository>(
  (ref) => SellerOrdersRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

/// One page (30) of the seller's orders, newest first.
final sellerOrdersProvider = FutureProvider.autoDispose.family<SellerPage<SellerOrder>, int>(
  (ref, page) => ref.watch(sellerOrdersRepositoryProvider).page(page),
);

/// The shop's message thread with the customer for one order.
final orderMessagesProvider = FutureProvider.autoDispose.family<List<OrderMessage>, String>(
  (ref, orderId) => ref.watch(sellerOrdersRepositoryProvider).messages(orderId),
);
