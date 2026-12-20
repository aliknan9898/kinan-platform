// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/money/money.dart';
import 'package:kinan_shop/features/catalog/data/catalog_repository_impl.dart';
import 'package:kinan_shop/features/catalog/domain/product.dart';

import '../../support/api_fixture.dart';
import '../../support/fake_http.dart';

void main() {
  test('browse: card view for the delivery country; prices become Money in the listing currency', () async {
    RequestOptions? seen;
    final repo = CatalogRepositoryImpl(
      kinanClient(
        FakeAdapter((o, _) {
          seen = o;
          return json(200, {
            'total': 41,
            'items': [
              {
                'id': 'l1',
                'title': 'Lamp',
                'title_ar': 'مصباح',
                'currency': 'usd',
                'min_price': 19.99,
                'was_min_price': 24.5,
                'images': ['https://img/x.jpg'],
                'shop': {'name': 'Shop'},
                'rating': 4.5,
                'taxes_included': true,
              },
              {'id': 'l2', 'title': 'Mug', 'currency': 'usd', 'min_price': 7, 'images': []},
            ],
          });
        }),
      ),
    );
    final page = await repo.browse(const CatalogQuery(text: ' lamp ', country: 'gb', limit: 500));
    expect(seen!.uri.path, '/api/catalog');
    expect(seen!.uri.queryParameters, {'view': 'card', 'offset': '0', 'limit': '60', 'q': 'lamp', 'country': 'GB'});
    expect(page.total, 41);
    expect(page.items.first.price, const Money(1999, 'USD'));
    expect(page.items.first.wasPrice, const Money(2450, 'USD'));
    expect(page.items.first.titleFor('ar'), 'مصباح');
    expect(page.items.first.shopName, 'Shop');
    expect(page.items.last.imageUrl, isNull);
    expect(page.items.last.titleFor('ar'), 'Mug');
    expect(page.items.first.taxesIncluded, isTrue, reason: 'DDP badge only where the backend says duties are included');
    expect(page.items.last.taxesIncluded, isFalse);
  });

  test('product: variants with stock, availability in the country; fx rates from config/public', () async {
    final repo = CatalogRepositoryImpl(
      kinanClient(
        FakeAdapter(
          (o, _) => o.uri.path == '/api/config/public'
              ? json(200, {
                  'currency': 'usd',
                  'fx': {
                    'base': 'USD',
                    'rates': {'USD': 1, 'EUR': 0.92, 'GBP': 0.79, 'BAD': 'x'},
                    'updated_at': 1700000000000,
                  },
                })
              : json(200, {
                  'id': 'l1',
                  'title': 'Lamp',
                  'currency': 'usd',
                  'images': ['a', 'b'],
                  'description': '<b>not html</b>',
                  'availability': {'available': false},
                  'skus': [
                    {'mp_sku_id': 'v_1', 'props': 'Red', 'price': 12, 'in_stock': true},
                    {'mp_sku_id': 'v_2', 'props': 'Blue', 'price': 10.5, 'was': 14, 'in_stock': false},
                  ],
                }),
        ),
      ),
    );
    final p = await repo.product('l1', country: 'de');
    expect(p.availableInCountry, isFalse);
    expect(p.variants.map((v) => (v.id, v.price.minor, v.inStock)), [('v_1', 1200, true), ('v_2', 1050, false)]);
    expect(p.variants.last.wasPrice, const Money(1400, 'USD'));
    expect(p.fromPrice, const Money(1050, 'USD'));
    expect(p.description, '<b>not html</b>', reason: 'kept as plain text; the UI never renders it as HTML');
    final fx = await repo.fxRates();
    expect(fx.base, 'USD');
    expect(fx.rates, {'USD': 1.0, 'EUR': 0.92, 'GBP': 0.79});
  });

  /// Answers captured from the real backend (`tool/qa/seed_local_backend.js`, local throwaway database).
  Object fixture(String name) => jsonDecode(File('test/fixtures/qa/$name.json').readAsStringSync()) as Object;

  test('real backend shapes: catalogue cards carry no currency; delivered price, eta and shop are read', () async {
    final repo = CatalogRepositoryImpl(
      kinanClient(FakeAdapter((o, _) => json(200, fixture('catalog_gb')))),
      origin: Uri.parse('https://kinan.shop/'),
    );
    final page = await repo.browse(const CatalogQuery(country: 'GB'));
    expect(page.total, 8);
    final first = page.items.first;
    expect(first.price, const Money(1799, 'USD'), reason: 'no currency field → the shop currency (USD)');
    expect(first.deliveredPrice, const Money(2699, 'USD'));
    expect(first.tagPrice, first.deliveredPrice, reason: 'the price tag shows the delivered price when known');
    expect(first.eta, (8, 18));
    expect(first.shop!.id, 'sel_casanova');
    expect(first.titleFor('ar'), startsWith('غطاء'));
  });

  test('real backend shapes: product page, options, shop page with relative cover, config, categories, shops', () async {
    final repo = CatalogRepositoryImpl(
      kinanClient(
        FakeAdapter(
          (o, _) => json(200, switch (o.uri.path) {
            '/api/catalog/lst_qa1' => fixture('product_qa1'),
            '/api/shops/sel_casanova' => fixture('shop_casanova'),
            '/api/shops' => fixture('shops'),
            '/api/categories' => fixture('categories'),
            '/api/catalog/lst_qa1/delivery' => fixture('delivery_qa1'),
            _ => fixture('config_public'),
          }),
        ),
      ),
      origin: Uri.parse('https://kinan.shop/'),
    );
    final p = await repo.product('lst_qa1', country: 'GB');
    expect(p.optionGroups.single.values, ['Sand', 'Olive', 'Stone']);
    expect(p.variants.map((v) => v.pick.single), ['Sand', 'Olive', 'Stone']);
    expect(p.variants.first.price, const Money(1799, 'USD'));
    final shop = await repo.shop('sel_casanova');
    expect(shop.cover, startsWith('https://kinan.shop/img/c/sel_casanova'), reason: 'relative image paths resolve against the site');
    final cfg = await repo.storeConfig();
    expect(cfg.departments.map((d) => d.id), containsAll(['home-decor', 'sports', 'electronics']));
    expect(cfg.departments.first.groups, isNotEmpty);
    expect(cfg.countries.map((c) => c.code), contains('GB'));
    final cats = await repo.categories(country: 'GB');
    expect(cats.where((c) => c.count > 0).map((c) => c.id), ['beauty', 'home', 'electronics', 'sports']);
    expect((await repo.shops()).length, 4);
    final eta = await repo.delivery('lst_qa1', country: 'GB');
    expect((eta!.minDays, eta.maxDays), (8, 18));
  });

  test('real backend shapes: shipping quote in minor units and the delivered total; Christmas arrival', () async {
    final repo = CatalogRepositoryImpl(
      kinanClient(
        FakeAdapter(
          (o, _) => json(200, switch (o.uri.path) {
            '/api/shipping/quote' => fixture('quote_qa1_gb_qty2'),
            _ => fixture('delivery_qa1'),
          }),
        ),
      ),
    );
    final q = (await repo.quote(listingId: 'lst_qa1', variantId: 'v_R8dQ0lDPHp4FGLmT', qty: 2, country: 'gb'))!;
    expect(q.fee, const Money(1250, 'USD'));
    expect(q.days, '8–14');
    expect(q.taxesIncluded, isFalse);
    expect(q.items(const Money(1799, 'USD'), 2), const Money(3598, 'USD'));
    expect(q.total(const Money(1799, 'USD'), 2), const Money(4848, 'USD'));
    final d = (await repo.delivery('lst_qa1', country: 'GB'))!;
    expect(d.christmas!.before, isFalse);
    expect(d.christmas!.orderBy, isNotNull);
  });

  test('a multi-buy saving lowers the items, never below zero', () {
    const q = ShippingQuote(fee: Money(500, 'USD'), itemsSubtotal: Money(3000, 'USD'), consolidationSaving: Money(400, 'USD'));
    expect(q.total(const Money(1799, 'USD'), 2), const Money(3100, 'USD'));
    const big = ShippingQuote(fee: Money(0, 'USD'), consolidationSaving: Money(99999, 'USD'));
    expect(big.items(const Money(100, 'USD'), 1), const Money(0, 'USD'));
  });
}
