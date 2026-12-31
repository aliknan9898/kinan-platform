// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/l10n/european_text.dart';

import '../../../core/money/money.dart';
import 'product.dart';

/// Catalogue sort orders the backend understands (`sort=` on `GET /api/catalog`).
enum CatalogSort {
  newest('new'),
  priceAsc('price_asc'),
  priceDesc('price_desc');

  const CatalogSort(this.wire);
  final String wire;
}

/// One catalogue request: the same filters as the website (`catalogQuery()` in public/shop.html).
class CatalogQuery {
  const CatalogQuery({
    this.text = '',
    this.category,
    this.collection,
    this.group,
    this.shopId,
    this.sort = CatalogSort.newest,
    this.minPrice,
    this.maxPrice,
    this.country,
    this.offset = 0,
    this.limit = 24,
  });

  final String text;
  final String? category;

  /// Department / seasonal collection id (`#/x/<id>`), optionally narrowed to one aisle ([group]).
  final String? collection;
  final String? group;
  final String? shopId;
  final CatalogSort sort;

  /// Price filters in the sale currency (major units), already converted from the customer's currency.
  final double? minPrice;
  final double? maxPrice;
  final String? country;
  final int offset;
  final int limit;

  CatalogQuery page(int offset) => CatalogQuery(
    text: text,
    category: category,
    collection: collection,
    group: group,
    shopId: shopId,
    sort: sort,
    minPrice: minPrice,
    maxPrice: maxPrice,
    country: country,
    offset: offset,
    limit: limit,
  );

  /// Identity for caching: same filters → same list.
  String get key => [text, category, collection, group, shopId, sort.wire, minPrice, maxPrice, country].join('|');

  @override
  bool operator ==(Object other) => other is CatalogQuery && other.key == key && other.offset == offset && other.limit == limit;
  @override
  int get hashCode => Object.hash(key, offset, limit);
}

/// A product category with how many products can be delivered to the chosen country (`GET /api/categories`).
class Category {
  const Category({required this.id, required this.en, required this.ar, required this.count});
  final String id;
  final String en;
  final String ar;
  final int count;
  String nameFor(String language) => language == 'ar' && ar.isNotEmpty ? ar : europeanText(en, language) ?? en;
}

/// A sub-aisle of a department (`groups` in a collection).
class CollectionGroup {
  const CollectionGroup({required this.id, required this.en, required this.ar, required this.count});
  final String id;
  final String en;
  final String ar;
  final int count;
  String nameFor(String language) => language == 'ar' && ar.isNotEmpty ? ar : europeanText(en, language) ?? en;
}

/// A department or seasonal collection (`collections` in `config/public`).
class StoreCollection {
  const StoreCollection({
    required this.id,
    required this.kind,
    required this.name,
    this.nameAr,
    this.emoji,
    this.image,
    this.count = 0,
    this.groups = const [],
    this.ends,
  });
  final String id;

  /// `department` (Shop by department) or a seasonal kind (e.g. christmas).
  final String kind;
  final String name;
  final String? nameAr;
  final String? emoji;
  final String? image;
  final int count;
  final List<CollectionGroup> groups;
  final DateTime? ends;
  bool get isDepartment => kind == 'department';
  String nameFor(String language) => language == 'ar' && (nameAr ?? '').isNotEmpty ? nameAr! : europeanText(name, language) ?? name;
}

/// Today's deals (`deals` in `config/public`).
class DealsInfo {
  const DealsInfo({required this.ids, required this.maxPct, this.ends});
  final List<String> ids;
  final int maxPct;
  final DateTime? ends;
}

/// A sales campaign (`campaign` in `config/public`).
class CampaignInfo {
  const CampaignInfo({required this.id, required this.name, this.nameAr, required this.live, required this.maxPct, this.ends});
  final String id;
  final String name;
  final String? nameAr;
  final bool live;
  final int maxPct;
  final DateTime? ends;
  String nameFor(String language) => language == 'ar' && (nameAr ?? '').isNotEmpty ? nameAr! : europeanText(name, language) ?? name;
}

/// The public shop configuration the storefront needs (subset of `GET /api/config/public`). Payment and stored-value
/// fields are deliberately not read (App Store 3.1.3: no stored value in the app).
class StoreConfig {
  final MobileHome home;
  const StoreConfig({
    this.home = const MobileHome(),
    this.collections = const [],
    this.deals,
    this.campaign,
    this.paymentsPaused = false,
    this.signupsPaused = false,
    this.googleSignIn = true,
    this.appleSignIn = true,
    this.whatsapp,
    this.countries = const [],
  });
  final List<StoreCollection> collections;
  final DealsInfo? deals;
  final CampaignInfo? campaign;
  final bool paymentsPaused;
  final bool signupsPaused;

  /// The backend can check a Google / Apple identity from the app (`google_native` / `apple_signin`). False only when
  /// the server says so; an unknown answer keeps the buttons.
  final bool googleSignIn;
  final bool appleSignIn;

  /// Support WhatsApp number (digits only) or null.
  final String? whatsapp;

  /// Countries the shop delivers to, sorted by English name (`countries` in `config/public`).
  final List<Country> countries;

  List<StoreCollection> get departments => collections.where((c) => c.isDepartment).toList();
  StoreCollection? collection(String id) => collections.where((c) => c.id == id).firstOrNull;
}

/// A delivery country: ISO 3166-1 alpha-2 code + English / Arabic names.
class Country {
  const Country({required this.code, required this.en, required this.ar, this.region = 'other'});
  final String code;
  final String en;
  final String ar;

  /// `europe`, `americas`, `oceania` or `other`: the groups of the country list.
  final String region;
  String nameFor(String language) => language == 'ar' && ar.isNotEmpty ? ar : europeanCountryName(code, language) ?? en;

  /// Regional-indicator flag emoji for the code (🇬🇧).
  String get flag => String.fromCharCodes(code.toUpperCase().codeUnits.map((c) => 0x1F1E6 + c - 65));
}

/// A shop in the shops list / search suggestions (`GET /api/shops`).
class ShopSummary {
  const ShopSummary({required this.id, required this.name, this.logo, this.description, this.products = 0, this.since});
  final String id;
  final String name;
  final String? logo;
  final String? description;
  final int products;
  final DateTime? since;
  ShopRef get ref => ShopRef(id: id, name: name, logo: logo);
}

/// A shop page (`GET /api/shops/:id`).
class ShopDetail extends ShopSummary {
  const ShopDetail({
    required super.id,
    required super.name,
    super.logo,
    super.description,
    super.products,
    super.since,
    this.cover,
    this.returnPolicy,
    this.rating,
    this.reviews = 0,
  });
  final String? cover;
  final String? returnPolicy;
  final double? rating;
  final int reviews;
}

class Review {
  const Review({this.id, required this.name, required this.rating, this.text, this.photos = const [], this.at});

  /// For "Report"; null when an older server did not send it.
  final String? id;
  final String name;
  final int rating;
  final String? text;
  final List<String> photos;
  final DateTime? at;
}

class ProductQuestion {
  const ProductQuestion({required this.question, this.answer, this.byAssistant = false});
  final String question;

  /// Null while it waits for an answer.
  final String? answer;
  final bool byAssistant;
}

class ProductReviews {
  const ProductReviews({this.average, this.count = 0, this.reviews = const []});
  final double? average;
  final int count;
  final List<Review> reviews;
}

/// `GET /api/catalog/:id/delivery`: delivery window to a country.
class DeliveryWindow {
  const DeliveryWindow({required this.minDays, required this.maxDays, this.from, this.to, this.christmas});
  final int minDays;
  final int maxDays;
  final DateTime? from;
  final DateTime? to;

  /// In the Christmas season only: whether it arrives before Christmas and the last day to order.
  final ChristmasArrival? christmas;
}

class ChristmasArrival {
  const ChristmasArrival({required this.before, this.orderBy});
  final bool before;
  final DateTime? orderBy;
}

/// `POST /api/shipping/quote` for one product line: shipping to the chosen country, in the sale currency.
class ShippingQuote {
  const ShippingQuote({
    required this.fee,
    this.itemsSubtotal,
    this.consolidationSaving,
    this.days,
    this.taxesIncluded = false,
    this.duty,
    this.handling,
    this.tax,
    this.importFee,
  });
  final Money fee;

  /// `pricing_subtotal`: what the items cost for this quantity when the shop prices them as a line.
  final Money? itemsSubtotal;

  /// Import charges saved by buying more than one (`consolidation_saving`).
  final Money? consolidationSaving;

  /// Transit days for the zone, as the backend writes them ("7–15").
  final String? days;

  /// `taxes_included` with its `included` parts: duty, customs handling fee, VAT / tax.
  final bool taxesIncluded;
  final Money? duty;
  final Money? handling;
  final Money? tax;

  /// `import_fee`: EU import duty added to delivery.
  final Money? importFee;

  /// Items for this quantity (after the multi-buy saving), as the website's `landed()` computes it.
  Money items(Money unitPrice, int qty) {
    final base = itemsSubtotal?.minor ?? unitPrice.minor * qty;
    final net = base - (consolidationSaving?.minor ?? 0);
    return Money(net < 0 ? 0 : net, fee.currency);
  }

  /// Delivered price: items + shipping.
  Money total(Money unitPrice, int qty) => Money(items(unitPrice, qty).minor + fee.minor, fee.currency);
}

/// A product the customer saved (`GET /api/buyer/wishlist`): price now and when saved, so a drop shows.
class SavedItem {
  const SavedItem({
    required this.listingId,
    required this.title,
    this.titleAr,
    this.imageUrl,
    this.price,
    this.priceWhenSaved,
    this.inStock = true,
  });
  final String listingId;
  final String title;
  final String? titleAr;
  final String? imageUrl;
  final Money? price;
  final Money? priceWhenSaved;
  final bool inStock;

  String titleFor(String lang) => lang == 'ar' && (titleAr ?? '').isNotEmpty ? titleAr! : title;

  /// The price went down since it was saved.
  bool get dropped =>
      price != null && priceWhenSaved != null && price!.currency == priceWhenSaved!.currency && price!.minor < priceWhenSaved!.minor;
}

class MobileHome {
  const MobileHome({
    this.en = '',
    this.ar = '',
    this.color = 'green',
    this.sort = CatalogSort.newest,
    this.campaign = true,
    this.deals = true,
    this.departments = true,
    this.categories = true,
  });
  final String en, ar, color;
  final CatalogSort sort;
  final bool campaign, deals, departments, categories;
  String banner(String lang) => lang == 'ar' && ar.isNotEmpty
      ? ar
      : en.isNotEmpty
      ? en
      : ar;
}
