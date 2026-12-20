// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// A seller's product waiting for review (`GET /api/admin/listings?status=pending_review&page=n`).
class PendingListing {
  const PendingListing({
    required this.id,
    required this.title,
    required this.shop,
    required this.category,
    required this.currency,
    required this.minPriceMinor,
    required this.maxPriceMinor,
    required this.variants,
    this.lowestMarginPct,
    this.image,
    this.submittedAt,
  });

  final String id;
  final String title;
  final String shop;
  final String category;
  final String currency;
  final int minPriceMinor;
  final int maxPriceMinor;
  final int variants;

  /// The thinnest margin over the variants (null when the cost is unknown): the reviewer's main check.
  final int? lowestMarginPct;
  final Uri? image;
  final DateTime? submittedAt;
}

class ListingsPage {
  const ListingsPage({required this.items, required this.total});
  final List<PendingListing> items;
  final int total;
}

abstract interface class ApprovalsRepository {
  Future<ListingsPage> pending();
  Future<void> approve(String id);
  Future<void> reject(String id, String reason);
}
