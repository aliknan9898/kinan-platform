// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';
import 'storefront.dart';

export 'storefront.dart';

/// A product in a catalogue list: exactly what the website's product card shows (`productCard()` in
/// public/shop.html). Prices are in the sale currency ([Money.currency], USD today); the UI shows them in the
/// customer's currency through [DisplayPrices].
class ProductCard {
  const ProductCard({
    required this.id,
    required this.title,
    required this.price,
    this.titleAr,
    this.wasPrice,
    this.deliveredPrice,
    this.taxesIncluded = false,
    this.dealPct,
    this.imageUrl,
    this.shop,
    this.rating,
    this.reviews = 0,
    this.eta,
    this.shipsFrom,
    this.shipPending = false,
  });

  final String id;
  final String title;
  final String? titleAr;

  /// Lowest variant price (`min_price`), product only.
  final Money price;

  /// `was_min_price`: shown struck through next to "Deal" when the product is on a deal.
  final Money? wasPrice;

  /// `delivered_price`: price including shipping to the chosen delivery country, when the backend knows it.
  final Money? deliveredPrice;

  /// `taxes_included`: the price already includes import duty and VAT for the chosen country (DDP badge).
  final bool taxesIncluded;

  /// `deal.pct`: the red "−N%" badge on the photo.
  final int? dealPct;
  final String? imageUrl;
  final ShopRef? shop;
  final double? rating;
  final int reviews;

  /// `eta: [min, max]` delivery days to the chosen country.
  final (int, int)? eta;

  /// ISO country the product ships from (EU warehouse / UK → "Ships from Europe / the UK").
  final String? shipsFrom;

  /// Shipping for this product is still being worked out (`ship_pending`): the list re-checks prices.
  final bool shipPending;

  /// What the price tag shows: delivered price when known, else the product price (website rule).
  Money get tagPrice => deliveredPrice ?? price;

  String? get shopName => shop?.name;

  String titleFor(String language) => language == 'ar' && (titleAr ?? '').isNotEmpty ? titleAr! : title;
}

/// The seller shown on a card or product page (`shop: {id, name, logo}`).
class ShopRef {
  const ShopRef({required this.id, required this.name, this.logo});
  final String id;
  final String name;
  final String? logo;
}

class ProductVariant {
  const ProductVariant({
    required this.id,
    required this.label,
    required this.price,
    required this.inStock,
    this.wasPrice,
    this.imageUrl,
    this.pick = const [],
    this.stock,
  });

  /// One value per [ProductDetail.optionGroups] entry, in order (`pick`).
  final List<String> pick;
  final int? stock;

  /// Public variant id (`v_…`), the `mp_sku_id` the cart and checkout send back.
  final String id;
  final String label;
  final Money price;
  final Money? wasPrice;
  final bool inStock;
  final String? imageUrl;
}

class ProductDetail {
  const ProductDetail({
    required this.id,
    required this.title,
    required this.images,
    required this.variants,
    this.titleAr,
    this.description,
    this.descriptionAr,
    this.shop,
    this.availableInCountry = true,
    this.rating,
    this.reviews = 0,
    this.category,
    this.optionGroups = const [],
    this.returnPolicy,
    this.dealPct,
    this.dealEnds,
    this.fulfillment,
  });

  final String id;
  final String title;
  final String? titleAr;

  /// Plain text from sellers: shown as text, never as HTML.
  final String? description;
  final String? descriptionAr;
  final List<String> images;
  final List<ProductVariant> variants;
  final ShopRef? shop;
  final double? rating;
  final int reviews;
  final String? category;

  /// `option_groups`: the variant pickers ("Colour": Sand / Olive / …); empty for a single-variant product.
  final List<OptionGroup> optionGroups;

  /// The shop's own return policy text (plain text).
  final String? returnPolicy;
  final int? dealPct;
  final DateTime? dealEnds;

  /// `warehouse` (checked at the hub, then shipped) or `direct` (own parcel from the supplier).
  final String? fulfillment;

  String? get shopName => shop?.name;

  /// False when the product cannot be delivered to the chosen country (no variant can be bought).
  final bool availableInCountry;

  Money? get fromPrice => variants.isEmpty ? null : variants.map((v) => v.price).reduce((a, b) => a.minor <= b.minor ? a : b);
}

class OptionGroup {
  const OptionGroup({required this.name, required this.values});
  final String name;
  final List<String> values;
}

class CatalogPage {
  const CatalogPage({required this.items, required this.total});
  final List<ProductCard> items;
  final int total;
}

abstract interface class CatalogRepository {
  /// Guests included. [CatalogQuery.country] (ISO alpha-2) filters to what can be delivered there and prices for it.
  Future<CatalogPage> browse(CatalogQuery query);
  Future<ProductDetail> product(String id, {String? country});

  /// Products by id, in the given order (recently viewed, saved).
  Future<List<ProductCard>> many(List<String> ids, {String? country});

  /// "Similar products" under a product page.
  Future<List<ProductCard>> together(String id, {String? country});
  Future<List<ProductCard>> similar(String id, {String? country});

  Future<ProductReviews> reviews(String id);

  /// Questions customers asked about a product; the answered ones come first.
  Future<List<ProductQuestion>> questions(String id);

  /// Asks one (signed-in customers). Kinan's assistant may answer at once, so AI consent comes before this call.
  Future<void> askQuestion(String id, String question);
  Future<DeliveryWindow?> delivery(String id, {required String country});

  /// The shop's display rates; cached by the caller.
  Future<FxRates> fxRates();

  /// `GET /api/config/public`: departments, deals, campaign — what the home page shows above the catalogue.
  Future<StoreConfig> storeConfig();
  Future<List<Category>> categories({String? country});
  Future<List<ShopSummary>> shops({String? query});
  Future<ShopDetail> shop(String id);

  /// Tells the shop which delivery country the customer confirmed (`POST country/confirm`), and saves it on the
  /// account when signed in (`PATCH buyer/profile`), like the website does.
  Future<void> confirmCountry(String code, {required bool signedIn});

  /// Shipping for [qty] of one variant to [country] (`POST shipping/quote`); null when it cannot be priced.
  Future<ShippingQuote?> quote({required String listingId, required String variantId, required int qty, required String country});

  /// Saved products of the signed-in customer (`/api/buyer/wishlist`).
  Future<bool> isSaved(String listingId);

  /// The signed-in customer's saved products, newest first.
  Future<List<SavedItem>> savedItems();

  Future<void> setSaved(String listingId, {required bool saved});
}

/// Converts sale-currency prices into the customer's currency exactly as the website does. What the card is charged
/// is always the order total the backend returns at checkout, never a number computed here.
class DisplayPrices {
  const DisplayPrices(this.rates, this.currency);

  final FxRates rates;

  /// EUR / GBP / USD: chosen by the customer, else from the delivery country ([FxRates.currencyForCountry]).
  final String currency;

  factory DisplayPrices.forCountry(FxRates rates, String? country, {String? chosen}) {
    final pick = (chosen ?? '').toUpperCase();
    final c = Money.supported.contains(pick) && rates.supports(pick) ? pick : FxRates.currencyForCountry(country);
    return DisplayPrices(rates, rates.supports(c) ? c : rates.base);
  }

  Money show(Money saleCurrencyPrice) => rates.convert(saleCurrencyPrice, currency);
}
