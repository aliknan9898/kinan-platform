// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/l10n/european_text.dart';

enum ReelTemplate { showcase, discountDrop, detailZoom, quickSpecs }

class ReelShop {
  const ReelShop({required this.id, required this.name, this.logo});
  final String id, name;
  final String? logo;
}

class ReelSku {
  const ReelSku({required this.id, required this.price, required this.inStock, required this.stock, this.pick, this.image});
  final String id;
  final Money price;
  final bool inStock;
  final int stock;

  /// One value for each option group, in their order.
  final List<String>? pick;
  final String? image;
}

class OptionGroup {
  const OptionGroup(this.name, this.values);
  final String name;
  final List<String> values;
}

class ReelProduct {
  const ReelProduct({
    required this.id,
    required this.title,
    required this.images,
    required this.price,
    required this.skus,
    this.titleAr = '',
    this.category,
    this.was,
    this.dealPercent,
    this.taxesIncluded = false,
    this.shop,
    this.options = const [],
  });
  final String id, title, titleAr;
  final List<String> images;
  final String? category;
  final Money price;
  final Money? was;
  final int? dealPercent;
  final bool taxesIncluded;
  final ReelShop? shop;
  final List<OptionGroup> options;
  final List<ReelSku> skus;

  String titleIn(String language) => language == 'ar' && titleAr.isNotEmpty ? titleAr : title;

  /// Nothing to choose: one tap adds it.
  ReelSku? get onlyChoice {
    final available = skus.where((s) => s.inStock).toList();
    return options.isEmpty && available.length == 1 ? available.single : null;
  }

  /// The variant for the values picked so far, or null when they do not make one.
  ReelSku? skuFor(List<String?> pick) {
    if (options.isEmpty) return skus.where((s) => s.inStock).firstOrNull ?? skus.firstOrNull;
    for (final s in skus) {
      final p = s.pick;
      if (p != null && p.length <= pick.length && [for (var i = 0; i < p.length; i++) p[i] == pick[i]].every((x) => x)) return s;
    }
    return null;
  }

  bool available(int group, String value) =>
      skus.any((s) => s.inStock && s.pick != null && group < s.pick!.length && s.pick![group] == value);
}

class ReelCounts {
  const ReelCounts({this.likes = 0, this.saves = 0, this.shares = 0});
  final int likes, saves, shares;
}

class Reel {
  const Reel({required this.product, required this.template, this.counts = const ReelCounts()});
  final ReelProduct product;
  final ReelTemplate template;
  final ReelCounts counts;
}

class FeedPage {
  const FeedPage({required this.enabled, required this.reels, required this.more, required this.cycled});
  final bool enabled, more, cycled;
  final List<Reel> reels;
}

class ReelCategory {
  const ReelCategory({required this.id, required this.en, required this.ar, required this.count});
  final String id, en, ar;
  final int count;
  String nameIn(String language) => language == 'ar' ? ar : europeanText(en, language) ?? en;
}

class ReelsConfig {
  const ReelsConfig({this.enabled = true, this.categories = const []});
  final bool enabled;
  final List<ReelCategory> categories;

  /// Categories that have reels now.
  List<ReelCategory> get live => categories.where((c) => c.count > 0).toList();
  String nameOf(String id, String language) => categories.where((c) => c.id == id).firstOrNull?.nameIn(language) ?? id;
}

/// Prices are shown in the currency of the delivery country, at the shop's own rates.
class ShopRates {
  const ShopRates({this.fx = const FxRates(base: 'USD', rates: {}), this.currencyByCountry = const {}, this.countries = const []});
  final FxRates fx;
  final Map<String, String> currencyByCountry;

  /// (code, English name, Arabic name) of every country Kinan delivers to.
  final List<(String, String, String)> countries;

  Money show(Money price, String? country) => country == null ? price : fx.convert(price, currencyByCountry[country] ?? 'USD');
}
