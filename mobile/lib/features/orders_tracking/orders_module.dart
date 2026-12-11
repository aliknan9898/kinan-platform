// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/di/providers.dart';
import 'data/order_tracking_repository_impl.dart';
import 'domain/order_tracking.dart';

/// Public providers of the orders / tracking feature.
final orderTrackingRepositoryProvider = Provider<OrderTrackingRepository>(
  (ref) => OrderTrackingRepositoryImpl(ref.watch(kinanApiClientProvider)),
);
