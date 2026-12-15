// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';

import '../../orders/domain/seller_order.dart' show SellerPage;
import 'product_prices.dart';

/// Website product filters (`products()` F list) — also the `status` query values.
enum ProductFilter { all, active, pendingReview, rejected, paused }

extension ProductFilterApi on ProductFilter {
  String get api => switch (this) {
    ProductFilter.all => 'all',
    ProductFilter.active => 'active',
    ProductFilter.pendingReview => 'pending_review',
    ProductFilter.rejected => 'rejected',
    ProductFilter.paused => 'paused',
  };
}

class SellerProduct {
  const SellerProduct({
    required this.id,
    required this.title,
    required this.status,
    required this.prices,
    this.imageUrl,
    this.reviewNote,
    this.syncError,
    this.fromKinanCatalogue = false,
  });

  final String id;
  final String title;

  /// `active`, `pending_review`, `paused`, `rejected`, `unavailable`.
  final String status;

  /// One price per option (sku).
  final List<Money> prices;
  final String? imageUrl;

  /// Kinan's note when the product needs changes.
  final String? reviewNote;
  final String? syncError;
  final bool fromKinanCatalogue;

  Money? get lowest => prices.isEmpty ? null : prices.reduce((a, b) => a.minor <= b.minor ? a : b);
  Money? get highest => prices.isEmpty ? null : prices.reduce((a, b) => a.minor >= b.minor ? a : b);
}

class ProductsPage {
  const ProductsPage({required this.page, required this.counts});
  final SellerPage<SellerProduct> page;

  /// Products per filter (website tab counts), keyed by [ProductFilterApi.api].
  final Map<String, int> counts;
}

abstract interface class SellerProductsRepository {
  Future<ProductsPage> page(ProductFilter filter, int page);

  /// `PATCH /api/seller/products/:id {status}` — `paused` or `active` (Go live).
  Future<void> setStatus(String id, String status);

  /// `POST /api/seller/products/remove {ids}`; returns how many were removed.
  Future<int> remove(List<String> ids);

  /// The website price editor's data: the product and the yuan rate.
  Future<ProductPrices> prices(String id);

  /// `PATCH /api/seller/products/:id {prices: {sku: major}}` — price changes go live right away (no review).
  Future<void> setPrices(String id, Map<String, Money> prices);

  /// `POST /api/seller/products/:id/resync` — cost and stock from the supplier again.
  Future<void> refresh(String id);
}
