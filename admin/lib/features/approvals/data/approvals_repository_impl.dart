// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/network/api_client.dart';

import '../../../core/admin_paths.dart';
import '../../../core/json_read.dart';
import '../domain/approvals.dart';

class ApprovalsRepositoryImpl implements ApprovalsRepository {
  ApprovalsRepositoryImpl(this.api);
  final ApiClient api;

  /// Only https images on the shop's own or known hosts are loaded; anything else is not shown.
  static Uri? _image(Map<String, dynamic> j) {
    for (final key in ['own_images', 'images']) {
      for (final v in (j[key] is List ? j[key] as List : const [])) {
        final u = v is String ? Uri.tryParse(v) : null;
        if (u != null && u.scheme == 'https' && u.host.isNotEmpty) return u;
      }
    }
    return null;
  }

  static PendingListing listing(Map<String, dynamic> j) {
    final skus = J.list(j['skus']);
    final prices = [for (final s in skus) J.minor(s['price'])]..sort();
    final margins = [
      for (final s in skus)
        if (s['margin_pct'] is num) J.i(s['margin_pct']),
    ]..sort();
    return PendingListing(
      id: J.s(j['id']),
      title: J.s(j['title']),
      shop: J.s(j['shop']),
      category: J.s(j['category']),
      currency: J.currency(j['currency']),
      minPriceMinor: prices.isEmpty ? 0 : prices.first,
      maxPriceMinor: prices.isEmpty ? 0 : prices.last,
      variants: skus.length,
      lowestMarginPct: margins.isEmpty ? null : margins.first,
      image: _image(j),
      submittedAt: J.time(J.map(j['review'])['submitted_at'] ?? j['created_at']),
    );
  }

  @override
  Future<ListingsPage> pending() async {
    final r = await api.get<Map<String, dynamic>>(AdminPaths.listings, query: {'status': 'pending_review', 'page': '1'});
    return ListingsPage(items: [for (final j in J.list(r['items'])) listing(j)], total: J.i(r['total']));
  }

  @override
  Future<void> approve(String id) => api.post<dynamic>(AdminPaths.listingApprove(id));

  @override
  Future<void> reject(String id, String reason) => api.post<dynamic>(AdminPaths.listingReject(id), data: {'reason': reason});
}
