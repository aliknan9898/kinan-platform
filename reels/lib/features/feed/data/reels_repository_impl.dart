// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/network/api_client.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/reels_paths.dart';
import '../domain/reel.dart';
import '../domain/taste.dart';
import 'cart_json.dart';

class ReelsRepositoryImpl implements ReelsRepository {
  ReelsRepositoryImpl({required this.raw, required this.origin}) : api = KinanApiClient(raw);
  final ApiClient raw;
  final KinanApiClient api;

  /// `https://kinan.shop/`: some photos and logos are paths on the site.
  final Uri origin;

  static const pageSize = 8;

  @override
  Future<(ReelsConfig, ShopRates)> configuration() async {
    final config = api.getObject(
      ReelsPaths.config,
      (r) => ReelsConfig(
        enabled: r.json['enabled'] != false,
        categories: [
          for (final c in r.objects('categories'))
            ReelCategory(id: c.str('id'), en: c.strOrNull('en') ?? '', ar: c.strOrNull('ar') ?? '', count: c.intOrNull('count') ?? 0),
        ],
      ),
    );
    // Without the rates, prices stay in the shop's own currency.
    final rates = api.getObject(ReelsPaths.shopConfig, _rates).catchError((Object _) => const ShopRates());
    return (await config, await rates);
  }

  static ShopRates _rates(JsonReader r) {
    final fx = r.objOrNull('fx');
    Map<String, T> only<T>(Object? m) => {
      if (m is Map<String, dynamic>)
        for (final MapEntry(:key, :value) in m.entries)
          if (value is T) key.toUpperCase(): value,
    };
    return ShopRates(
      fx: FxRates(
        base: (fx?.strOrNull('base') ?? r.strOrNull('currency') ?? 'USD').toUpperCase(),
        rates: {for (final e in only<num>(fx?.json['rates']).entries) e.key: e.value.toDouble()},
      ),
      currencyByCountry: only<String>(r.json['currency_by_country']),
      countries: [
        if (r.json['countries'] case final List<dynamic> l)
          for (final c in l)
            if (c case [final String code, final String en, final String ar, ...])
              (code, en, ar)
            else if (c case [final String code, final String en, ...])
              (code, en, en),
      ],
    );
  }

  @override
  Future<FeedPage> feed(FeedRequest q) => api.getObject(
    ReelsPaths.feed,
    query: {
      'seen': q.seen.join(','),
      'seed': '${q.seed}',
      'limit': '$pageSize',
      if (q.query.isNotEmpty) 'q': q.query,
      if (q.guest != null) 'sig': jsonEncode(q.guest!.toFeedJson()),
      'start': ?q.start,
    },
    (r) => FeedPage(
      enabled: r.json['enabled'] != false,
      more: r.flag('more'),
      cycled: r.flag('cycled'),
      reels: r.objects('items').map(_reel).toList(),
    ),
  );

  String? _url(String? path) {
    if (path == null) return null;
    final u = Uri.tryParse(path);
    return u == null ? null : origin.resolveUri(u).toString();
  }

  Reel _reel(JsonReader r) {
    final p = r.objOrNull('product') ?? const JsonReader({});
    final currency = p.strOrNull('currency') ?? 'USD';
    Money? money(JsonReader from, String key) => switch (from.numOrNull(key)) {
      final num n => Money.fromMajor(n, currency),
      _ => null,
    };
    final shop = p.objOrNull('shop');
    final counts = r.objOrNull('counts');
    return Reel(
      template: switch (r.strOrNull('template')) {
        'discount_drop' => ReelTemplate.discountDrop,
        'detail_zoom' => ReelTemplate.detailZoom,
        'quick_specs' => ReelTemplate.quickSpecs,
        _ => ReelTemplate.showcase,
      },
      counts: ReelCounts(
        likes: counts?.intOrNull('likes') ?? 0,
        saves: counts?.intOrNull('saves') ?? 0,
        shares: counts?.intOrNull('shares') ?? 0,
      ),
      product: ReelProduct(
        id: p.str('id'),
        title: p.strOrNull('title') ?? '',
        titleAr: p.strOrNull('title_ar') ?? '',
        images: [for (final i in p.strings('images')) ?_url(i)],
        category: p.strOrNull('category'),
        price: money(p, 'min_price') ?? Money(0, currency),
        was: money(p, 'was_min_price'),
        dealPercent: p.objOrNull('deal')?.numOrNull('pct')?.round(),
        taxesIncluded: p.flag('taxes_included'),
        shop: shop == null || shop.strOrNull('id') == null
            ? null
            : ReelShop(id: shop.str('id'), name: shop.strOrNull('name') ?? '', logo: _url(shop.strOrNull('logo'))),
        options: [
          if (p.json['option_groups'] != null)
            for (final g in p.objects('option_groups'))
              OptionGroup(g.strOrNull('name') ?? '', [
                if (g.json['values'] case final List<dynamic> values)
                  for (final v in values) '${v is Map ? v['value'] ?? '' : v}',
              ]),
        ],
        skus: [
          for (final s in p.objects('skus'))
            ReelSku(
              id: s.strOrNull('mp_sku_id') ?? '',
              price: money(s, 'price') ?? money(p, 'min_price') ?? Money(0, currency),
              inStock: s.flag('in_stock'),
              stock: s.numOrNull('stock')?.floor() ?? 1,
              pick: switch (s.json['pick']) {
                final List<dynamic> l => [for (final v in l) '$v'],
                _ => null,
              },
              image: _url(s.strOrNull('image')),
            ),
        ],
      ),
    );
  }

  @override
  Future<void> sendEvents(List<({ReelEvent event, String productId})> events) => raw.post<dynamic>(
    ReelsPaths.events,
    data: {
      'events': [
        for (final e in events) {'type': e.event.wire, 'listing_id': e.productId},
      ],
    },
  );

  static AccountPrefs _prefs(JsonReader r) =>
      AccountPrefs(personalized: r.json['personalized'] != false, interests: r.strings('interests'), liked: r.strings('liked'));

  @override
  Future<AccountPrefs> prefs() => api.getObject(ReelsPaths.prefs, _prefs);
  @override
  Future<AccountPrefs> setPrefs({bool? personalized, List<String>? interests}) =>
      api.putObject(ReelsPaths.prefs, {'personalized': ?personalized, 'interests': ?interests}, _prefs);
  @override
  Future<AccountPrefs> resetPrefs() => api.postObject(ReelsPaths.resetPrefs, const <String, dynamic>{}, _prefs);
  @override
  Future<AccountPrefs> join(GuestTaste guest) => api.postObject(ReelsPaths.sync, {'signals': guest.toJson()}, _prefs);

  @override
  Future<Set<String>> followed() => api.getObject(ReelsPaths.follows, (r) => r.strings('shops').toSet());
  @override
  Future<void> follow(String shopId, {required bool on}) =>
      on ? raw.post<dynamic>(ReelsPaths.follow(shopId)) : raw.delete<dynamic>(ReelsPaths.follow(shopId));
  @override
  Future<Set<String>> saved() async => {
    for (final x in await raw.get<List<dynamic>>(ReelsPaths.wishlist))
      if (x case {'listing_id': final String id}) id,
  };
  @override
  Future<void> save(String productId, {required bool on}) =>
      on ? raw.post<dynamic>(ReelsPaths.saved(productId)) : raw.delete<dynamic>(ReelsPaths.saved(productId));

  @override
  Future<List<CartLine>> cart() async => cartFromJson((await raw.get<Map<String, dynamic>>(ReelsPaths.cart))['items']);
  @override
  Future<void> setCart(List<CartLine> lines) => raw.put<dynamic>(ReelsPaths.cart, data: {'items': cartToJson(lines)});
}
