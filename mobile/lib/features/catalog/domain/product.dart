// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';

/// A product in a catalogue list. Prices are in the sale currency ([Money.currency], USD today); the UI shows them in
/// the customer's currency through [DisplayPrices].
class ProductCard {
  const ProductCard({
    required this.id,
    required this.title,
    required this.price,
    this.titleAr,
    this.wasPrice,
    this.imageUrl,
    this.shopName,
    this.rating,
  });

  final String id;
  final String title;
  final String? titleAr;

  /// Lowest variant price, delivered price where the backend knows it (duty / VAT included for UK and EU).
  final Money price;
  final Money? wasPrice;
  final String? imageUrl;
  final String? shopName;
  final double? rating;

  String titleFor(String language) => language == 'ar' && (titleAr ?? '').isNotEmpty ? titleAr! : title;
}

class ProductVariant {
  const ProductVariant({required this.id, required this.label, required this.price, required this.inStock, this.wasPrice, this.imageUrl});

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
    this.shopName,
    this.availableInCountry = true,
  });

  final String id;
  final String title;
  final String? titleAr;

  /// Plain text from sellers: shown as text, never as HTML.
  final String? description;
  final String? descriptionAr;
  final List<String> images;
  final List<ProductVariant> variants;
  final String? shopName;

  /// False when the product cannot be delivered to the chosen country (no variant can be bought).
  final bool availableInCountry;

  Money? get fromPrice => variants.isEmpty ? null : variants.map((v) => v.price).reduce((a, b) => a.minor <= b.minor ? a : b);
}

class CatalogPage {
  const CatalogPage({required this.items, required this.total});
  final List<ProductCard> items;
  final int total;
}

abstract interface class CatalogRepository {
  /// Guests included. [country] (ISO alpha-2) filters to what can be delivered there and prices for it.
  Future<CatalogPage> browse({String? query, String? category, int offset = 0, int limit = 40, String? country});
  Future<ProductDetail> product(String id, {String? country});

  /// The shop's display rates; cached by the caller.
  Future<FxRates> fxRates();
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
