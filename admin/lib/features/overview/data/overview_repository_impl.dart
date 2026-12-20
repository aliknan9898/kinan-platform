// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/network/api_client.dart';

import '../../../core/admin_paths.dart';
import '../domain/overview.dart';

class OverviewRepositoryImpl implements OverviewRepository {
  OverviewRepositoryImpl(this.api);
  final ApiClient api;

  static int _minor(Object? v) => v is num && v.isFinite ? (v * 100).round() : 0;
  static int _int(Object? v) => v is num && v.isFinite ? v.toInt() : 0;

  @override
  Future<Overview> load() async => decode(await api.get<Map<String, dynamic>>(AdminPaths.overview));

  static Overview decode(Map<String, dynamic> r) {
    final k = r['kpis'] is Map<String, dynamic> ? r['kpis'] as Map<String, dynamic> : const <String, dynamic>{};
    final byStatus = r['by_status'] is Map<String, dynamic> ? r['by_status'] as Map<String, dynamic> : const <String, dynamic>{};
    return Overview(
      currency: (r['currency'] is String ? r['currency'] as String : 'gbp').toUpperCase(),
      revenue30dMinor: _minor(k['revenue_30d']),
      revenuePrev30dMinor: k['revenue_prev_30d'] is num ? _minor(k['revenue_prev_30d']) : null,
      orders30d: _int(k['orders_30d']),
      activeOrders: byStatus.entries.where((e) => !Overview.finished.contains(e.key)).fold(0, (a, e) => a + _int(e.value)),
      listingsPending: _int(k['listings_pending']),
      activeSellers: _int(k['active_sellers']),
      daily: [
        for (final d in (r['daily'] is List ? r['daily'] as List : const []))
          if (d is Map && d['date'] is String) (day: d['date'] as String, revenueMinor: _minor(d['revenue'])),
      ],
      alerts: [
        for (final a in (r['alerts'] is List ? r['alerts'] as List : const []))
          if (a is Map && a['text'] is String) (kind: a['kind'] is String ? a['kind'] as String : '', text: a['text'] as String),
      ],
      alertsTotal: _int(r['alerts_total']),
    );
  }
}
