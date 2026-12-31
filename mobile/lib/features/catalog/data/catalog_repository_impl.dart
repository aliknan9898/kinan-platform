// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';
import '../../../core/network/kinan_api_client.dart';
import '../domain/product.dart';

/// Public catalogue routes (guests included): `catalog`, `catalog/many`, `catalog/:id` (+ `/similar`, `/reviews`,
/// `/delivery`), `categories`, `shops`, `shops/:id`, `config/public`. Prices arrive in major units of the sale
/// currency and become [Money] here. The backend omits `currency` on catalogue answers: it is then the shop's
/// currency from `config/public` ([saleCurrency], USD today).
class CatalogRepositoryImpl implements CatalogRepository {
  CatalogRepositoryImpl(this._api, {this._origin, this.saleCurrency = 'USD'});
  final KinanApiClient _api;
  final Uri? _origin;
  final String saleCurrency;

  @override
  Future<CatalogPage> browse(CatalogQuery q) => _api.getObject(
    KinanPaths.catalog,
    (r) => CatalogPage(total: r.intOrNull('total') ?? 0, items: r.objects('items').map(card).toList()),
    query: {
      'view': 'card',
      'offset': q.offset,
      'limit': q.limit.clamp(1, 60),
      if (q.text.trim().isNotEmpty) 'q': q.text.trim(),
      'category': ?q.category,
      'collection': ?q.collection,
      'group': ?q.group,
      'seller_id': ?q.shopId,
      if (q.sort != CatalogSort.newest) 'sort': q.sort.wire,
      if (q.minPrice != null) 'min_price': _price(q.minPrice!),
      if (q.maxPrice != null) 'max_price': _price(q.maxPrice!),
      if (q.country != null) 'country': q.country!.toUpperCase(),
    },
  );

  static String _price(double v) => (v * 100).round() / 100 == v.roundToDouble() ? '${v.round()}' : '${(v * 100).round() / 100}';

  @override
  Future<List<ProductCard>> many(List<String> ids, {String? country}) async {
    if (ids.isEmpty) return const [];
    final page = await _api.getObject(
      KinanPaths.catalogMany,
      (r) => r.objects('items').map(card).toList(),
      query: {'ids': ids.take(60).join(','), if (country != null) 'country': country.toUpperCase()},
    );
    final byId = {for (final p in page) p.id: p};
    return [for (final id in ids) ?byId[id]];
  }

  @override
  Future<List<ProductCard>> together(String id, {String? country}) => _api.getObject(
    KinanPaths.together(id),
    (r) => r.objects('items').map(card).toList(),
    query: {if (country != null) 'country': country.toUpperCase()},
  );
  @override
  Future<List<ProductCard>> similar(String id, {String? country}) => _api.getObject(
    KinanPaths.similar(id),
    (r) => r.objects('items').map(card).toList(),
    query: {if (country != null) 'country': country.toUpperCase()},
  );

  @override
  Future<List<ProductQuestion>> questions(String id) => _api.getObject(
    KinanPaths.questions(id),
    (r) => [
      for (final q in r.objects('questions'))
        if (q.strOrNull('question') case final question?)
          ProductQuestion(question: question, answer: q.strOrNull('answer'), byAssistant: q.strOrNull('by') == 'ai'),
    ],
  );

  @override
  Future<void> askQuestion(String id, String question) => _api.postObject(KinanPaths.questions(id), {'question': question}, (_) {});

  @override
  Future<ProductReviews> reviews(String id) => _api.getObject(
    KinanPaths.reviews(id),
    (r) => ProductReviews(
      average: r.numOrNull('average'),
      count: r.intOrNull('count') ?? 0,
      reviews: [
        for (final v in r.objects('reviews'))
          Review(
            id: v.strOrNull('id'),
            name: v.strOrNull('name') ?? '',
            rating: (v.intOrNull('rating') ?? 0).clamp(0, 5),
            text: v.strOrNull('text'),
            photos: [for (final p in v.strings('photos')) ?_url(p)],
            at: v.timeOrNull('at'),
          ),
      ],
    ),
  );

  @override
  Future<DeliveryWindow?> delivery(String id, {required String country}) => _api.getObject(KinanPaths.delivery(id), (r) {
    final lo = r.intOrNull('min_days');
    final hi = r.intOrNull('max_days');
    if (lo == null || hi == null || hi <= 0) return null;
    final x = r.objOrNull('christmas');
    return DeliveryWindow(
      minDays: lo,
      maxDays: hi,
      from: r.timeOrNull('from'),
      to: r.timeOrNull('to'),
      christmas: x == null ? null : ChristmasArrival(before: x.flag('before'), orderBy: x.timeOrNull('order_by')),
    );
  }, query: {'country': country.toUpperCase()});

  @override
  Future<ProductDetail> product(String id, {String? country}) => _api.getObject(KinanPaths.product(id), (r) {
    final cur = r.strOrNull('currency') ?? saleCurrency;
    final groups = [
      for (final g in r.objects('option_groups'))
        OptionGroup(name: g.strOrNull('name') ?? '', values: [for (final v in g.objects('values')) ?v.strOrNull('value')]),
    ];
    return ProductDetail(
      id: r.str('id'),
      title: r.str('title'),
      titleAr: r.strOrNull('title_ar'),
      description: r.strOrNull('description'),
      descriptionAr: r.strOrNull('description_ar'),
      images: [for (final i in r.strings('images')) ?_url(i)],
      shop: _shop(r.objOrNull('shop')),
      availableInCountry: r.objOrNull('availability')?.json['available'] != false,
      rating: r.numOrNull('rating'),
      reviews: r.intOrNull('reviews') ?? 0,
      category: r.strOrNull('category'),
      returnPolicy: r.strOrNull('return_policy'),
      dealPct: r.objOrNull('deal')?.intOrNull('pct'),
      dealEnds: r.objOrNull('deal')?.timeOrNull('ends'),
      fulfillment: r.strOrNull('fulfillment'),
      optionGroups: groups,
      variants: [
        for (final s in r.objects('skus'))
          ProductVariant(
            id: s.str('mp_sku_id'),
            label: s.strOrNull('props') ?? '',
            price: s.moneyFromMajor('price', cur),
            wasPrice: s.numOrNull('was') == null ? null : s.moneyFromMajor('was', cur),
            inStock: s.flag('in_stock'),
            imageUrl: _url(s.strOrNull('image')),
            pick: [
              for (final v in (s.json['pick'] is List ? s.json['pick'] as List : const []))
                if (v is String) v,
            ],
            stock: s.intOrNull('stock'),
          ),
      ],
    );
  }, query: {if (country != null) 'country': country.toUpperCase()});

  @override
  Future<FxRates> fxRates() => _api.getObject(KinanPaths.configPublic, _fx);

  static FxRates _fx(JsonReader r) {
    final fx = r.objOrNull('fx');
    final base = (fx?.strOrNull('base') ?? r.strOrNull('currency') ?? 'USD').toUpperCase();
    final rates = <String, double>{};
    final raw = fx?.json['rates'];
    if (raw is Map) {
      for (final e in raw.entries) {
        if (e.key is String && e.value is num && (e.value as num) > 0) rates[(e.key as String).toUpperCase()] = (e.value as num).toDouble();
      }
    }
    return FxRates(base: base, rates: rates, updatedAt: fx?.timeOrNull('updated_at'));
  }

  @override
  Future<StoreConfig> storeConfig() => _api.getObject(KinanPaths.configPublic, (r) {
    final deals = r.objOrNull('deals');
    final campaign = r.objOrNull('campaign');
    final home = r.objOrNull('mobile_home');
    return StoreConfig(
      home: MobileHome(
        en: home?.strOrNull('en') ?? '',
        ar: home?.strOrNull('ar') ?? '',
        color: home?.strOrNull('color') ?? 'green',
        sort: CatalogSort.values.firstWhere((s) => s.wire == home?.strOrNull('sort'), orElse: () => CatalogSort.newest),
        campaign: home?.json['campaign'] != false,
        deals: home?.json['deals'] != false,
        departments: home?.json['departments'] != false,
        categories: home?.json['categories'] != false,
      ),
      paymentsPaused: r.flag('payments_paused'),
      signupsPaused: r.flag('signups_paused'),
      googleSignIn: r.json['google_native'] != false,
      appleSignIn: r.json['apple_signin'] != false,
      whatsapp: r.strOrNull('whatsapp'),
      deals: deals == null
          ? null
          : DealsInfo(ids: deals.strings('ids'), maxPct: deals.intOrNull('max_pct') ?? 0, ends: deals.timeOrNull('ends')),
      campaign: campaign == null
          ? null
          : CampaignInfo(
              id: campaign.strOrNull('id') ?? '',
              name: campaign.strOrNull('name') ?? '',
              nameAr: campaign.strOrNull('name_ar'),
              live: campaign.flag('live'),
              maxPct: campaign.intOrNull('max_pct') ?? 0,
              ends: campaign.timeOrNull('ends'),
            ),
      collections: [
        for (final c in r.objects('collections'))
          if (c.strOrNull('id') != null && c.strOrNull('name') != null)
            StoreCollection(
              id: c.str('id'),
              kind: c.strOrNull('kind') ?? 'seasonal',
              name: c.str('name'),
              nameAr: c.strOrNull('name_ar'),
              emoji: c.strOrNull('emoji'),
              image: _url(c.strOrNull('image')),
              count: c.intOrNull('count') ?? 0,
              ends: c.timeOrNull('ends'),
              groups: [
                for (final g in c.objects('groups'))
                  if (g.strOrNull('id') != null)
                    CollectionGroup(
                      id: g.str('id'),
                      en: g.strOrNull('en') ?? g.str('id'),
                      ar: g.strOrNull('ar') ?? '',
                      count: g.intOrNull('count') ?? 0,
                    ),
              ],
            ),
      ],
      countries: [
        for (final c in (r.json['countries'] is List ? r.json['countries'] as List : const []))
          if (c is List && c.length >= 2 && c[0] is String && c[1] is String && RegExp(r'^[A-Z]{2}$').hasMatch(c[0] as String))
            Country(
              code: c[0] as String,
              en: c[1] as String,
              ar: c.length > 2 && c[2] is String ? c[2] as String : '',
              region: c.length > 3 && c[3] is String ? c[3] as String : 'other',
            ),
      ],
    );
  });

  @override
  Future<List<Category>> categories({String? country}) => _api.getList(
    KinanPaths.categories,
    (c) => Category(id: c.str('id'), en: c.strOrNull('en') ?? c.str('id'), ar: c.strOrNull('ar') ?? '', count: c.intOrNull('count') ?? 0),
    query: {if (country != null) 'country': country.toUpperCase()},
  );

  @override
  Future<List<ShopSummary>> shops({String? query}) => _api.getList(
    KinanPaths.shops,
    (s) => ShopSummary(
      id: s.str('id'),
      name: s.strOrNull('name') ?? s.str('id'),
      logo: _url(s.strOrNull('logo')),
      description: s.strOrNull('description'),
      products: s.intOrNull('products') ?? 0,
      since: s.timeOrNull('since'),
    ),
    query: {if ((query ?? '').trim().isNotEmpty) 'q': query!.trim()},
  );

  @override
  Future<ShopDetail> shop(String id) => _api.getObject(
    KinanPaths.shop(id),
    (s) => ShopDetail(
      id: s.str('id'),
      name: s.strOrNull('name') ?? s.str('id'),
      logo: _url(s.strOrNull('logo')),
      description: s.strOrNull('description'),
      products: s.intOrNull('products') ?? 0,
      since: s.timeOrNull('since'),
      cover: _url(s.strOrNull('cover')),
      returnPolicy: s.strOrNull('return_policy'),
      rating: s.numOrNull('rating'),
      reviews: s.intOrNull('reviews') ?? 0,
    ),
  );

  @override
  Future<void> confirmCountry(String code, {required bool signedIn}) async {
    final c = code.toUpperCase();
    await _api.postObject(KinanPaths.countryConfirm, {'country': c}, (_) => null);
    if (signedIn) await _api.patchObject(KinanPaths.profile, {'delivery_country': c}, (_) => null);
  }

  @override
  Future<ShippingQuote?> quote({required String listingId, required String variantId, required int qty, required String country}) =>
      _api.postObject(
        KinanPaths.shippingQuote,
        {
          'items': [
            {'listing_id': listingId, 'mp_sku_id': variantId, 'qty': qty},
          ],
          'country_code': country.toUpperCase(),
        },
        (r) {
          final fee = r.numOrNull('fee');
          if (fee == null) return null;
          Money? m(JsonReader? o, String k) => switch (o?.numOrNull(k)) {
            final double v when v > 0 => Money.fromMajor(v, saleCurrency),
            _ => null,
          };
          final inc = r.objOrNull('included');
          return ShippingQuote(
            fee: Money.fromMajor(fee, saleCurrency),
            itemsSubtotal: switch (r.numOrNull('pricing_subtotal')) {
              final double v => Money.fromMajor(v, saleCurrency),
              null => null,
            },
            consolidationSaving: m(r, 'consolidation_saving'),
            days: r.strOrNull('days')?.replaceAll('-', '–'),
            taxesIncluded: r.flag('taxes_included'),
            duty: m(inc, 'duty'),
            handling: m(inc, 'handling'),
            tax: m(inc, 'tax'),
            importFee: m(r, 'import_fee'),
          );
        },
      );

  @override
  Future<List<SavedItem>> savedItems() => _api.getList(KinanPaths.wishlist, (x) {
    final cur = x.strOrNull('currency') ?? saleCurrency;
    Money? m(String k) => switch (x.numOrNull(k)) {
      final double v => Money.fromMajor(v, cur),
      null => null,
    };
    return SavedItem(
      listingId: x.str('listing_id'),
      title: x.strOrNull('title') ?? '',
      titleAr: x.strOrNull('title_ar'),
      imageUrl: _url(x.strOrNull('image')),
      price: m('price'),
      priceWhenSaved: m('price_when_saved'),
      inStock: x.json['in_stock'] != false,
    );
  });

  @override
  Future<bool> isSaved(String listingId) => _api.getObject(KinanPaths.wishlistItem(listingId), (r) => r.flag('saved'));

  @override
  Future<void> setSaved(String listingId, {required bool saved}) async {
    if (saved) {
      await _api.postObject(KinanPaths.wishlistItem(listingId), const <String, Object>{}, (_) => null);
    } else {
      await _api.deleteObject(KinanPaths.wishlistItem(listingId), (_) => null);
    }
  }

  /// One product card of a catalogue answer (also used by the shopping assistant, which answers with the same cards).
  ProductCard card(JsonReader c) {
    final cur = c.strOrNull('currency') ?? saleCurrency;
    final images = c.strings('images');
    final eta = c.json['eta'];
    return ProductCard(
      id: c.str('id'),
      title: c.str('title'),
      titleAr: c.strOrNull('title_ar'),
      price: c.moneyFromMajor('min_price', cur),
      wasPrice: c.numOrNull('was_min_price') == null ? null : c.moneyFromMajor('was_min_price', cur),
      deliveredPrice: c.numOrNull('delivered_price') == null ? null : c.moneyFromMajor('delivered_price', cur),
      taxesIncluded: c.flag('taxes_included'),
      dealPct: c.objOrNull('deal')?.intOrNull('pct'),
      imageUrl: images.isEmpty ? null : _url(images.first),
      shop: _shop(c.objOrNull('shop')),
      rating: c.numOrNull('rating'),
      reviews: c.intOrNull('reviews') ?? 0,
      eta: eta is List && eta.length == 2 && eta[0] is num && eta[1] is num ? ((eta[0] as num).toInt(), (eta[1] as num).toInt()) : null,
      shipsFrom: c.strOrNull('ships_from'),
      shipPending: c.flag('ship_pending'),
    );
  }

  ShopRef? _shop(JsonReader? s) {
    final id = s?.strOrNull('id');
    final name = s?.strOrNull('name');
    if (s == null || name == null) return null;
    return ShopRef(id: id ?? '', name: name, logo: _url(s.strOrNull('logo')));
  }

  /// Image paths the backend sends relative to the site (`/img/c/…`) become absolute against the API origin.
  String? _url(String? u) {
    if (u == null || u.isEmpty) return null;
    if (u.startsWith('https://') || u.startsWith('http://')) return u;
    final o = _origin;
    if (o == null || !u.startsWith('/') || u.startsWith('//')) return null;
    return o.resolve(u).toString();
  }
}
