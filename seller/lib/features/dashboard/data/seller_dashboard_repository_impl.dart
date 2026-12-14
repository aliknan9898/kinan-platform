// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_shop/core/network/kinan_api_client.dart';

import '../../../core/seller_paths.dart';
import '../../earnings/data/seller_earnings_repository_impl.dart';
import '../../orders/data/seller_orders_repository_impl.dart';
import '../domain/seller_dashboard.dart';

class SellerDashboardRepositoryImpl implements SellerDashboardRepository {
  SellerDashboardRepositoryImpl(this._api);
  final KinanApiClient _api;

  static const _countKeys = ['all', 'active', 'pending_review', 'rejected', 'paused', 'unavailable', 'sync_errors'];

  static SellerDashboard decode(JsonReader r) {
    final counts = r.objOrNull('counts');
    final earnings = r.objOrNull('earnings');
    return SellerDashboard(
      counts: {for (final k in _countKeys) k: counts?.intOrNull(k) ?? 0},
      orderCount: r.intOrNull('orderCount') ?? 0,
      recent: [for (final o in r.objects('recent')) SellerOrdersRepositoryImpl.decodeOrder(o)],
      awaitingPayment: r.intOrNull('awaiting') ?? 0,
      problems: r.intOrNull('problems') ?? 0,
      preparing: r.intOrNull('preparing') ?? 0,
      balance: SellerEarningsRepositoryImpl.decodeBalance(earnings ?? const JsonReader({})),
    );
  }

  @override
  Future<SellerDashboard> dashboard() => _api.getObject(SellerPaths.dashboard, decode);
}
