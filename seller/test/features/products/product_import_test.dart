// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_seller/features/catalog/catalog_module.dart';
import 'package:kinan_seller/features/products/domain/product_csv.dart';
import 'package:kinan_seller/features/products/domain/supplier_import.dart';
import 'package:kinan_seller/features/products/presentation/bulk_upload_screen.dart';
import 'package:kinan_seller/features/products/presentation/link_import_screen.dart';
import 'package:kinan_seller/features/products/presentation/manual_product_screen.dart';
import 'package:kinan_seller/features/products/presentation/product_prices_screen.dart';
import 'package:kinan_seller/features/products/presentation/supplier_review_screen.dart';
import 'package:kinan_seller/l10n/server_text.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/backend.dart';
import '../../support/fake_http.dart';
import '../../support/fixtures.dart';
import '../../support/seller_test_app.dart';

Map<String, dynamic> _body(Object? data) => data is String ? jsonDecode(data) as Map<String, dynamic> : data! as Map<String, dynamic>;

final _config = {
  'currency': 'usd',
  'cny_rate': 7,
  'categories': [
    {'id': 'men', 'en': 'Men', 'ar': 'رجال'},
  ],
};

Map<String, dynamic> _taobao({String type = 'WITH_MATERIAL'}) => {
  'taobao_item_id': 123456789,
  'item_type': type,
  'title': '夹克 Jacket',
  'images': <String>[],
  'description': '<p>Warm&nbsp;<b>fleece</b></p>',
  'skus': [
    {'mp_sku_id': 's1', 'props': 'Black / L', 'cost_cny': 70, 'stock': 500, 'suggested_price': 13},
    {'mp_sku_id': 's2', 'props': 'Black / XL', 'cost_cny': 140, 'stock': 3, 'suggested_price': 26},
  ],
};

Finder _k(String key) => find.byKey(Key(key));

Future<void> _open(WidgetTester tester, SellerTestApp app, String choice) async {
  addTearDown(app.dispose);
  await app.pump(tester);
  for (final key in ['tab.products', 'products.add', choice]) {
    await tester.tap(_k(key));
    await tester.pumpAndSettle();
  }
}

SellerTestApp _app(ResponseBody? Function(RequestOptions o) extra, {Map<String, dynamic>? shopJson, String language = 'en'}) =>
    SellerTestApp(
      backend(
        shopJson: shopJson,
        extra: (o) =>
            extra(o) ??
            switch (o.uri.path) {
              '/api/config/public' => json(200, _config),
              // Without `page` the server answers the whole list.
              '/api/seller/products' when o.method == 'GET' && !o.uri.queryParameters.containsKey('page') => json(200, <Object>[]),
              _ => null,
            },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
      language: language,
    );

Future<void> _read(WidgetTester tester, String text) async {
  await tester.enterText(_k('import.link'), text);
  await tester.tap(_k('import.read'));
  await tester.pumpAndSettle();
}

Future<void> _show<T>(WidgetTester tester, Finder target, {bool up = false}) async {
  await tester.scrollUntilVisible(
    target,
    up ? -300 : 300,
    scrollable: find.descendant(of: find.byType(T), matching: find.byType(Scrollable)).first,
  );
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
}

Future<void> _tap<T>(WidgetTester tester, String key, {bool up = false}) async {
  await _show<T>(tester, _k(key), up: up);
  await tester.tap(_k(key));
  await tester.pumpAndSettle();
}

Future<void> _pickMen(WidgetTester tester) async {
  await _tap<SupplierReviewScreen>(tester, 'review.category', up: true);
  await tester.tap(find.text('Men').last);
  await tester.pumpAndSettle();
}

void main() {
  group('product links', () {
    test('each site goes to its own import; the link is found inside share text', () {
      LinkSource? source(String s) => classifyProductLink(s)?.source;
      expect(source('https://kinan.shop/p/abc'), LinkSource.kinan);
      expect(source('https://item.taobao.com/item.htm?id=1'), LinkSource.taobao);
      expect(source('https://detail.tmall.com/item.htm?id=1'), LinkSource.taobao);
      expect(source('https://ar.aliexpress.com/item/1005.html'), LinkSource.aliexpress);
      expect(source('https://cjdropshipping.com/product/x-p-1.html'), LinkSource.cj);
      expect(source('www.banggood.com/x-p-1.html'), LinkSource.banggood);
      expect(source('https://shop.example.com/lamp'), LinkSource.external);
      expect(classifyProductLink('【淘宝】https://e.tb.cn/h.abc?tk=1 「夹克」 open Taobao')?.link, 'https://e.tb.cn/h.abc?tk=1');
    });

    test('a look-alike domain is not the supplier, and unsafe or empty text is refused', () {
      expect(classifyProductLink('https://nottaobao.com/item')?.source, LinkSource.external);
      expect(classifyProductLink('https://taobao.com.example.org/item')?.source, LinkSource.external);
      for (final s in ['', 'desk lamp', 'https://user:pass@taobao.com/', 'https://taobao.com:8080/x', 'https://taobao.com/${'x' * 600}']) {
        expect(classifyProductLink(s), isNull, reason: s);
      }
    });

    test('Kinan product pages', () {
      expect(kinanProductId('https://kinan.shop/p/lst_1?ref=a'), 'lst_1');
      expect(kinanProductId('https://kinan.shop/shop#/p/lst_2'), 'lst_2');
      expect(kinanProductId('https://kinan.shop/cart'), isNull);
    });
  });

  group('CSV', () {
    test('the template reads back', () {
      final rows = parseProductCsv(productCsvTemplate);
      expect(rows, hasLength(2));
      expect(rows.first['title'], 'Waterproof jacket');
      expect(rows.first['description'], 'Warm fleece lining');
      expect(rows.last['source_link'], '');
    });

    test('semicolons, quotes, line breaks in a cell, blank lines and spaced column names', () {
      final rows = parseProductCsv('\ufeffTitle;Cost CNY;Description\r\n"A ""big"" lamp";12;"one\ntwo; three"\r\n;;\r\nB;3');
      expect(rows, [
        {'title': 'A "big" lamp', 'cost_cny': '12', 'description': 'one\ntwo; three'},
        {'title': 'B', 'cost_cny': '3', 'description': ''},
      ]);
    });

    test('nothing without the column names', () {
      expect(parseProductCsv(''), isEmpty);
      expect(parseProductCsv('Lamp,3\nChair,4\n'), isEmpty);
    });
  });

  test('server messages are translated, names and amounts kept', () {
    expect(serverText('CJdropshipping is not connected', 'ar'), 'CJdropshipping غير متصل');
    expect(
      serverText('Banggood sets a minimum selling price of \$9.50 for Red (brand rule) — raise your price', 'fr'),
      'Banggood fixe un prix de vente minimum de \$9.50 pour Red (règle de la marque). Augmentez votre prix.',
    );
    expect(serverText('Enter a price for option 2', 'ar'), 'أدخل سعرًا صحيحًا لـ option 2');
    expect(serverText('Something new', 'de'), 'Something new');
  });

  testWidgets('Taobao: read, priced with the markup, then sent for review once with every field', (tester) async {
    final app = _app(
      (o) => switch ((o.method, o.uri.path)) {
        ('POST', '/api/seller/products/preview') => json(200, _taobao()),
        ('POST', '/api/seller/products') => json(200, {'id': 'n1', 'status': 'pending_review'}),
        _ => null,
      },
    );
    await _open(tester, app, 'add.link');
    await _read(tester, 'not a link');
    expect(_k('import.error'), findsOneWidget);
    await _read(tester, 'Look: https://item.taobao.com/item.htm?id=123456789 nice');
    expect(_body(app.adapter.to('/api/seller/products/preview').single.data), {'link': 'https://item.taobao.com/item.htm?id=123456789'});
    expect(find.byType(SupplierReviewScreen), findsOneWidget);
    expect(tester.widget<TextField>(_k('review.description')).controller!.text, 'Warm fleece');

    await tester.enterText(_k('review.title'), 'Warm jacket');
    await _tap<SupplierReviewScreen>(tester, 'review.submit');
    expect(find.text('Choose a category'), findsOneWidget);
    await _pickMen(tester);
    await _show<SupplierReviewScreen>(tester, _k('review.markup'));
    expect(tester.widget<TextField>(_k('review.markup')).controller!.text, '30');
    await tester.enterText(_k('review.markup'), '50');
    await _tap<SupplierReviewScreen>(tester, 'review.applyMarkup');
    await _show<SupplierReviewScreen>(tester, _k('review.price.1'));
    await tester.enterText(_k('review.price.1'), '');
    await _tap<SupplierReviewScreen>(tester, 'review.submit');
    expect(find.text('Every option needs a price.'), findsOneWidget);
    await _show<SupplierReviewScreen>(tester, _k('review.price.1'), up: true);
    await tester.enterText(_k('review.price.1'), '29.9');
    Iterable<Object?> sent() => app.adapter.calls.where((c) => c.method == 'POST' && c.path == '/api/seller/products').map((c) => c.data);
    expect(sent(), isEmpty);
    await _tap<SupplierReviewScreen>(tester, 'review.submit');
    expect(_body(sent().single), {
      'link': 'https://item.taobao.com/item.htm?id=123456789',
      'title': 'Warm jacket',
      'description': 'Warm fleece',
      'category': 'men',
      'prices': {'s1': 15, 's2': 29.9},
    });
    expect(find.byType(SupplierReviewScreen), findsNothing);
    expect(find.byType(LinkImportScreen), findsNothing);
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets('Taobao general catalogue: own photos and the right to use them come first', (tester) async {
    final app = _app(
      (o) => switch ((o.method, o.uri.path)) {
        ('POST', '/api/seller/products/preview') => json(200, _taobao(type: 'WITHOUT_MATERIAL')),
        ('POST', '/api/seller/products') => json(200, {'id': 'n1'}),
        _ => null,
      },
    );
    await _open(tester, app, 'add.link');
    await _read(tester, 'https://e.tb.cn/h.abc');
    await _pickMen(tester);
    await _tap<SupplierReviewScreen>(tester, 'review.submit');
    expect(find.text('Add at least one photo of your own for this product.'), findsOneWidget);
    await _show<SupplierReviewScreen>(tester, _k('review.photos'), up: true);
    await tester.enterText(_k('review.photos'), 'https://img.example.com/a.jpg');
    await _tap<SupplierReviewScreen>(tester, 'review.submit');
    expect(find.text('Confirm that you own the photos, or remove them.'), findsOneWidget);
    await _tap<SupplierReviewScreen>(tester, 'review.rights', up: true);
    await _tap<SupplierReviewScreen>(tester, 'review.submit');
    final sent = _body(app.adapter.calls.lastWhere((c) => c.method == 'POST').data);
    expect(sent['own_images'], ['https://img.example.com/a.jpg']);
    expect(sent['images_rights_confirmed'], isTrue);
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets('a Taobao product already in the shop opens instead of being added again', (tester) async {
    final app = _app(
      (o) => switch ((o.method, o.uri.path)) {
        ('POST', '/api/seller/products/preview') => json(200, _taobao()),
        ('GET', '/api/seller/products') when !o.uri.queryParameters.containsKey('page') => json(200, [
          {...product(id: 'other'), 'taobao_item_id': '55'},
          {...product(id: 'mine'), 'taobao_item_id': '123456789'},
        ]),
        _ => null,
      },
    );
    await _open(tester, app, 'add.link');
    await _read(tester, 'https://item.taobao.com/item.htm?id=123456789');
    expect(find.byType(SupplierReviewScreen), findsNothing);
    expect(tester.widget<ProductPricesScreen>(find.byType(ProductPricesScreen)).productId, 'mine');
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets('CJ is sent by its product id; a refusal stays on the form in Arabic', (tester) async {
    var refuse = true;
    final app = _app(
      (o) => switch ((o.method, o.uri.path)) {
        ('POST', '/api/seller/products/cj/preview') => json(200, {
          'cj_pid': 'pid-9',
          'title': 'Desk lamp',
          'skus': [
            {'mp_sku_id': 'v1', 'props': '', 'cost_sale': 4.5, 'suggested_price': 9},
          ],
        }),
        ('POST', '/api/seller/products/cj') => refuse ? json(503, {'error': 'CJdropshipping is not connected'}) : json(200, {'id': 'n1'}),
        _ => null,
      },
      language: 'ar',
    );
    await _open(tester, app, 'add.link');
    await _read(tester, 'https://cjdropshipping.com/product/lamp-p-9.html');
    await _tap<SupplierReviewScreen>(tester, 'review.category');
    await tester.tap(find.text('رجال').last);
    await tester.pumpAndSettle();
    await _tap<SupplierReviewScreen>(tester, 'review.submit');
    expect(find.text('CJdropshipping غير متصل'), findsOneWidget);
    refuse = false;
    await _tap<SupplierReviewScreen>(tester, 'review.submit');
    final sent = _body(app.adapter.to('/api/seller/products/cj').last.data);
    expect(sent['ref'], 'pid-9');
    expect(sent.containsKey('link'), isFalse);
    expect(sent['prices'], {'v1': 9});
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets('another site fills the manual form, which keeps its link', (tester) async {
    final app = _app(
      (o) => switch ((o.method, o.uri.path)) {
        ('POST', '/api/seller/products/link-preview') => json(200, {
          'title': 'Oak chair',
          'host': 'shop.example.com',
          'description': 'Solid oak',
          'price': 80,
          'currency': 'EUR',
        }),
        _ => null,
      },
    );
    await _open(tester, app, 'add.link');
    await _read(tester, 'https://shop.example.com/chair');
    expect(find.text('Oak chair'), findsOneWidget);
    await _tap<LinkImportScreen>(tester, 'import.manual');
    final draft = tester.widget<ManualProductScreen>(find.byType(ManualProductScreen)).draft!;
    expect((draft.title, draft.description, draft.sourceLink), ('Oak chair', 'Solid oak', 'https://shop.example.com/chair'));
    expect(find.text('Oak chair'), findsOneWidget);
    expect(find.text('Taobao'), findsNothing);
  });

  testWidgets('an unreadable site still offers the manual form with the link', (tester) async {
    final app = _app(
      (o) => o.uri.path == '/api/seller/products/link-preview'
          ? json(422, {'error': 'This site did not provide readable product data. You can enter the details manually.'})
          : null,
    );
    await _open(tester, app, 'add.link');
    await _read(tester, 'https://shop.example.com/chair');
    expect(_k('import.error'), findsOneWidget);
    expect(_k('import.manual'), findsOneWidget);
  });

  testWidgets('a Kinan link opens the catalogue product; one not for resale says so', (tester) async {
    final app = _app(
      (o) => switch (o.uri.path) {
        '/api/seller/kinan-catalog/gone' => json(404, {'error': 'not here'}),
        _ => null,
      },
    );
    await _open(tester, app, 'add.link');
    await _read(tester, 'https://kinan.shop/p/gone');
    expect(find.text('This Kinan product is not available for resale.'), findsOneWidget);
    await _read(tester, 'https://kinan.shop/cart');
    expect(find.text('Paste the link of a product page on kinan.shop.'), findsOneWidget);
    await tester.enterText(_k('import.search'), 'lamp');
    await _tap<LinkImportScreen>(tester, 'import.searchGo');
    expect(tester.widget<KinanCatalogScreen>(find.byType(KinanCatalogScreen)).query, 'lamp');
    expect(app.adapter.to('/api/seller/kinan-catalog').last.query['q'], 'lamp');
  });

  testWidgets('import switched off, or a supplier not connected: nothing is asked of the server', (tester) async {
    final app = _app((_) => null, shopJson: {...shop(), 'supplier_imports': false});
    await _open(tester, app, 'add.link');
    await _read(tester, 'https://item.taobao.com/item.htm?id=1');
    expect(find.text('Supplier import is disabled for this account.'), findsOneWidget);
    expect(app.adapter.calls.every((c) => c.method == 'GET'), isTrue);
  });

  testWidgets('AliExpress not connected: the manual form takes over', (tester) async {
    final app = _app(
      (_) => null,
      shopJson: {
        ...shop(),
        'product_sources': [
          {'id': 'aliexpress', 'available': false},
          {'id': 'cj', 'available': true},
        ],
      },
    );
    await _open(tester, app, 'add.link');
    await _read(tester, 'https://www.aliexpress.com/item/1005.html');
    expect(find.text('Supplier connection is unavailable.'), findsOneWidget);
    await _tap<LinkImportScreen>(tester, 'import.manual');
    expect(find.byType(ManualProductScreen), findsOneWidget);
    expect(app.adapter.calls.every((c) => c.method == 'GET'), isTrue);
  });

  group('spreadsheet', () {
    SellerTestApp withFile(List<int> bytes, ResponseBody Function(RequestOptions) answer, {String language = 'en'}) =>
        _app((o) => o.uri.path == '/api/seller/products/bulk' ? answer(o) : null, language: language)
          ..csvFile = (name: 'list.csv', bytes: bytes);

    Future<void> choose(WidgetTester tester) => _tap<BulkUploadScreen>(tester, 'csv.choose');

    testWidgets('counted first, sent once after the confirmation, problems shown per row', (tester) async {
      final app = withFile(
        utf8.encode('title,price,option\nLamp,9,Red\nLamp,9,Blue\nChair,,\n'),
        (_) => json(200, {
          'created': 1,
          'failed': 1,
          'results': [
            {'row': 2, 'title': 'Lamp', 'ok': true, 'id': 'n1'},
            {'row': 4, 'title': 'Chair', 'ok': false, 'error': 'Add at least one photo'},
          ],
        }),
        language: 'ar',
      );
      await _open(tester, app, 'add.csv');
      await _tap<BulkUploadScreen>(tester, 'csv.template');
      expect(app.shared.single.$1, 'kinan-products.csv');
      await choose(tester);
      expect(find.text('list.csv: الصفوف: 3، المنتجات: 2'), findsOneWidget);
      expect(app.adapter.to('/api/seller/products/bulk'), isEmpty);
      await _tap<BulkUploadScreen>(tester, 'csv.upload');
      expect((_body(app.adapter.to('/api/seller/products/bulk').single.data)['rows'] as List).first, {
        'title': 'Lamp',
        'price': '9',
        'option': 'Red',
      });
      expect(find.text('منتجات أُرسلت للمراجعة: 1'), findsOneWidget);
      expect(find.text('الصف 4، Chair: أضف صورة واحدة على الأقل'), findsOneWidget);
      expect(_k('csv.upload'), findsNothing);
    });

    testWidgets('no answer: warns that products may exist, never sends again by itself', (tester) async {
      final app = withFile(
        utf8.encode('title,price\nLamp,9\n'),
        (o) => throw DioException(requestOptions: o, type: DioExceptionType.receiveTimeout),
      );
      await _open(tester, app, 'add.csv');
      await choose(tester);
      await _tap<BulkUploadScreen>(tester, 'csv.upload');
      expect(app.adapter.to('/api/seller/products/bulk'), hasLength(1));
      expect(find.textContaining('some products may have been added'), findsOneWidget);
      expect(_k('csv.upload'), findsNothing);
    });

    for (final (name, bytes, text) in [
      ('an Excel file', [0x50, 0x4b, 3, 4, 0xff, 0xfe], 'This file can’t be read'),
      ('no column names', utf8.encode('Lamp,9\n'), 'No rows found'),
      ('too many rows', utf8.encode('title\n${'Lamp\n' * 201}'), 'Up to 200 rows'),
    ]) {
      testWidgets('$name is refused before anything is sent', (tester) async {
        final app = withFile(bytes, offline);
        await _open(tester, app, 'add.csv');
        await choose(tester);
        expect(find.textContaining(text), findsOneWidget);
        expect(_k('csv.upload'), findsNothing);
      });
    }
  });

  testWidgets('both screens fit a narrow phone with large text, in Arabic', (tester) async {
    final app = _app(
      (o) => o.uri.path == '/api/seller/products/preview' ? json(200, _taobao(type: 'WITHOUT_MATERIAL')) : null,
      language: 'ar',
    );
    await _open(tester, app, 'add.link');
    await tester.binding.setSurfaceSize(const Size(320, 2600));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    await _read(tester, 'https://e.tb.cn/h.abc');
    expect(find.byType(SupplierReviewScreen), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  test('the file picker brings no permission and no camera', () {
    final lock = File('pubspec.lock').readAsStringSync();
    expect(lock, contains('file_selector_android'));
    expect(lock, isNot(contains('image_picker')));
  });
}
