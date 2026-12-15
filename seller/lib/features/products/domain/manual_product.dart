// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';

/// Website `manualForm()`: where the item is bought when it sells. Taobao ships to Kinan's China warehouse;
/// AliExpress ships straight to the customer.
enum ManualSource { taobao, aliexpress }

/// One option row of the manual form (`variants[]`).
class ManualVariant {
  const ManualVariant({this.name = '', this.price, this.stock = 99, this.cost});
  final String name;
  final Money? price;
  final int stock;

  /// Private cost: yuan for Taobao, the sale currency for AliExpress. Optional.
  final Money? cost;
}

class ProductCategory {
  const ProductCategory(this.id, this.en, this.ar);
  final String id;
  final String en;
  final String ar;
}

/// The manual product form: a new product (no [id]) or one of the seller's manual / AliExpress products.
class ManualProduct {
  const ManualProduct({
    this.id,
    this.source = ManualSource.taobao,
    this.sourceLink = '',
    this.title = '',
    this.description = '',
    this.titleAr = '',
    this.descriptionAr = '',
    this.keywords = '',
    this.category = '',
    this.weightKg = '',
    this.images = const [],
    this.variants = const [ManualVariant()],
  });

  final String? id;
  final ManualSource source;
  final String sourceLink;
  final String title;
  final String description;

  /// Only when the seller wrote them (`ar_manual`); empty means Kinan translates automatically.
  final String titleAr;
  final String descriptionAr;

  /// Comma separated, as typed.
  final String keywords;
  final String category;

  /// As typed; empty means 0.5 kg.
  final String weightKg;

  /// Photos kept from the product (https links or the website's uploaded `data:image/…` photos) and https links added
  /// in the app. Uploading from the phone needs the owner-approved photo picker (S-12).
  final List<String> images;
  final List<ManualVariant> variants;

  bool get isNew => id == null;

  /// The body of `POST /api/seller/products/manual` and `PUT /api/seller/products/:id/manual`.
  Map<String, dynamic> toJson() => {
    'category': category,
    'source': source.name,
    'source_link': sourceLink.trim(),
    'title': title.trim(),
    'description': description.trim(),
    'title_ar': titleAr.trim(),
    'description_ar': descriptionAr.trim(),
    'keywords': keywords.trim(),
    'weight_kg': weightKg.trim(),
    'images': images,
    'variants': [
      for (final v in variants)
        {
          'name': v.name.trim(),
          'price': v.price == null ? 0 : num.parse(v.price!.amountText),
          'stock': v.stock,
          'cost_cny': v.cost == null ? null : num.parse(v.cost!.amountText),
        },
    ],
  };
}

/// What the form needs besides the product: `GET /api/config/public`.
class ManualFormConfig {
  const ManualFormConfig({required this.currency, required this.categories, this.aliexpressDeliveryDays});
  final String currency;
  final List<ProductCategory> categories;
  final String? aliexpressDeliveryDays;
}

/// Website photo rule (`publishManual`): at most 6, each an https link (or a photo the product already has).
final httpsPhoto = RegExp(r'''^https://[^\s"'<>]{8,500}$''');

abstract interface class ManualProductRepository {
  Future<ManualFormConfig> config();

  /// `GET /api/seller/products/:id` as the manual form.
  Future<ManualProduct> load(String id);

  /// Returns the product's status: `pending_review` (sent to Kinan) or its current one (an approved product whose
  /// title, description and photos did not change stays live).
  Future<String> submit(ManualProduct product);
}
