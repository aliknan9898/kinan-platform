// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';

/// One product of the Kinan catalogue (`kinanCatalog.browse` in src/services/catalog/kinanCatalog.js). Suppliers are not shown.
class CatalogItem {
  const CatalogItem({
    required this.id,
    required this.title,
    required this.kinanPrice,
    required this.options,
    required this.added,
    this.imageUrl,
    this.deliveryDays,
  });
  final String id;
  final String title;
  final String? imageUrl;

  /// The lowest Kinan price of its options: what the seller pays when a customer buys.
  final Money kinanPrice;
  final int options;
  final int? deliveryDays;

  /// Already in this seller's shop.
  final bool added;
}

class CatalogDepartment {
  const CatalogDepartment(this.id, this.name);
  final String id;
  final String name;
}

class CatalogPage {
  const CatalogPage({required this.items, required this.page, required this.pages, required this.total, required this.departments});
  final List<CatalogItem> items;
  final int page;
  final int pages;
  final int total;
  final List<CatalogDepartment> departments;
}

/// `GET /api/seller/kinan-catalog?q&dept&page` — the website `#/catalog?…` query.
typedef CatalogQuery = ({String q, String dept, int page});

class CatalogOption {
  const CatalogOption({required this.skuId, required this.label, required this.kinanPrice, required this.suggestedPrice, this.stock});
  final String skuId;
  final String label;
  final Money kinanPrice;

  /// Kinan's suggestion: `max(kinan × 1.4, kinan + 2)`.
  final Money suggestedPrice;
  final int? stock;
}

/// Another shop selling the same catalogue product (website `offerNotice()`).
class CompetingOffer {
  const CompetingOffer(this.shopName, this.price);
  final String shopName;
  final Money price;
}

/// `kinanCatalog.details`: what the seller sees before adding a product to the shop.
class CatalogDetails {
  const CatalogDetails({
    required this.id,
    required this.title,
    required this.images,
    required this.options,
    this.competing = const [],
    this.deliveryDays,
  });
  final String id;
  final String title;
  final List<String> images;
  final List<CatalogOption> options;
  final List<CompetingOffer> competing;
  final int? deliveryDays;
}

abstract interface class KinanCatalogRepository {
  Future<CatalogPage> browse(CatalogQuery query);

  /// `GET /api/seller/kinan-catalog/:id`.
  Future<CatalogDetails> details(String id);

  /// `POST /api/seller/kinan-catalog/:id {prices}` — the product goes live in the shop right away (Kinan already
  /// reviewed it). Every price must be higher than its Kinan price; an active shop only.
  Future<void> add(String id, Map<String, Money> prices);
}
