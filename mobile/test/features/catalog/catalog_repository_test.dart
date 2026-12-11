// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/money/money.dart';
import 'package:kinan_shop/features/catalog/data/catalog_repository_impl.dart';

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
              },
              {'id': 'l2', 'title': 'Mug', 'currency': 'usd', 'min_price': 7, 'images': []},
            ],
          });
        }),
      ),
    );
    final page = await repo.browse(query: ' lamp ', country: 'gb', limit: 500);
    expect(seen!.uri.path, '/api/catalog');
    expect(seen!.uri.queryParameters, {'view': 'card', 'offset': '0', 'limit': '60', 'q': 'lamp', 'country': 'GB'});
    expect(page.total, 41);
    expect(page.items.first.price, const Money(1999, 'USD'));
    expect(page.items.first.wasPrice, const Money(2450, 'USD'));
    expect(page.items.first.titleFor('ar'), 'مصباح');
    expect(page.items.first.shopName, 'Shop');
    expect(page.items.last.imageUrl, isNull);
    expect(page.items.last.titleFor('ar'), 'Mug');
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
}
