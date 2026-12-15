// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import 'data/seller_dashboard_repository_impl.dart';
import 'data/seller_stats_repository_impl.dart';
import 'domain/seller_dashboard.dart';
import 'domain/seller_stats.dart';

final platformSupplierProvider = FutureProvider.autoDispose<bool>(
  (ref) => ref.watch(kinanApiClientProvider).getObject(KinanPaths.configPublic, (r) => r.flag('taobao_kinan')),
);

final sellerDashboardRepositoryProvider = Provider<SellerDashboardRepository>(
  (ref) => SellerDashboardRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

final sellerDashboardProvider = FutureProvider.autoDispose<SellerDashboard>(
  (ref) => ref.watch(sellerDashboardRepositoryProvider).dashboard(),
);

final sellerStatsRepositoryProvider = Provider<SellerStatsRepository>(
  (ref) => SellerStatsRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

/// Last 30 days, like the website's dashboard panel.
final sellerStatsProvider = FutureProvider.autoDispose<SellerStats>((ref) => ref.watch(sellerStatsRepositoryProvider).stats());
