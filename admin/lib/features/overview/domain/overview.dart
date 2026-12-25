// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// `GET /api/admin/overview` (src/services/admin/admin.js `overview()`), money in minor units of [currency].
class Overview {
  const Overview({
    required this.currency,
    required this.revenue30dMinor,
    required this.revenuePrev30dMinor,
    required this.orders30d,
    required this.activeOrders,
    required this.listingsPending,
    required this.activeSellers,
    required this.daily,
    required this.alerts,
    required this.alertsTotal,
  });

  final String currency;
  final int revenue30dMinor;

  /// The 30 days before; null from a server without the field (then no change is shown).
  final int? revenuePrev30dMinor;
  final int orders30d;

  /// Paid orders still on their way (not delivered, cancelled or refunded).
  final int activeOrders;
  final int listingsPending;
  final int activeSellers;
  final List<({String day, int revenueMinor})> daily;
  final List<({String kind, String text})> alerts;
  final int alertsTotal;

  /// Change against the previous 30 days in tenths of a percent (124 = +12.4%), or null when there is nothing to
  /// compare with.
  int? get changePermille {
    final prev = revenuePrev30dMinor;
    if (prev == null || prev <= 0) return null;
    return (((revenue30dMinor - prev) * 1000) / prev).round();
  }

  static const finished = {'delivered', 'cancelled', 'refunded', 'pending_payment'};
}

abstract interface class OverviewRepository {
  Future<Overview> load();
}
