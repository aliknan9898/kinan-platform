// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_seller/core/seller_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_seller/features/auth/data/seller_auth_repository_impl.dart';
import 'package:kinan_seller/features/auth/domain/seller_account.dart';
import 'package:kinan_seller/features/dashboard/data/seller_stats_repository_impl.dart';
import 'package:kinan_seller/features/earnings/domain/statement_period.dart';
import 'package:kinan_seller/features/earnings/data/seller_earnings_repository_impl.dart';
import 'package:kinan_seller/features/orders/data/seller_orders_repository_impl.dart';
import 'package:kinan_seller/features/products/data/seller_products_repository_impl.dart';
import 'package:kinan_seller/features/products/domain/product_prices.dart';
import 'package:flutter/widgets.dart' show Locale;
import 'package:kinan_seller/l10n/seller_localizations.dart';
import 'package:kinan_seller/l10n/server_labels.dart';
import 'package:kinan_seller/features/orders/presentation/order_card.dart' show orderRefLabel;
import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../support/fixtures.dart';

void main() {
  test('seller formatting preserves negative cents and grouping', () {
    expect(sellerMoney(const Money(-1, 'USD')), r'-$0.01');
    expect(sellerMoney(const Money(123456, 'EUR')), '€1,234.56');
    expect(sellerMoney(const Money(101, 'GBP')), '£1.01');
  });
  test('variant labels read the website formats', () {
    expect(variantLabel('Colour:Blue;Size:L'), 'Blue / L');
    expect(variantLabel('[{"value_name":"Red"},{"value":"XL"}]'), 'Red / XL');
    expect(variantLabel('{"Colour":"Green","Size":"M"}'), 'Green / M');
    expect(variantLabel(null), isNull);
    expect(variantLabel(''), isNull);
  });

  test('an order keeps money in minor units of its currency', () {
    final o = SellerOrdersRepositoryImpl.decodeOrder(
      JsonReader(order(purchase: {'direct': false, 'status': 'failed', 'status_label': 'Failed', 'error': 'Out of stock'})),
    );
    expect(o.revenue.minor, 4250);
    expect(SellerOrdersRepositoryImpl.decodeOrder(JsonReader({...order(), 'cost_cny': 50.4})).costCny, const Money(5040, 'CNY'));
    expect(o.revenue.currency, 'USD');
    expect(o.itemCount, 2);
    final tracked = SellerOrdersRepositoryImpl.decodeOrder(
      JsonReader({
        ...order(),
        'purchases': [
          {
            'logistics': [
              {'carrier': 'Courier', 'tracking': 'ABC'},
            ],
            'track': {
              'events': [
                {'text': 'Delivered'},
              ],
            },
          },
          {'status': 'WAIT_BUYER_PAY', 'pay_deadline': 'tomorrow'},
        ],
      }),
    );
    expect(tracked.parcels.first.numbers.single, 'Courier ABC');
    expect(tracked.parcels.first.events.single.$2, 'Delivered');
    expect(tracked.parcels.last.deadline, 'tomorrow');
    expect(o.purchase?.error, 'Out of stock');
    expect(o.lines.single.option, 'Blue / L');
  });

  test('a product shows its price range, review note and catalogue origin', () {
    final p = SellerProductsRepositoryImpl.decodeProduct(JsonReader({...product(status: 'rejected'), 'source': 'kinan'}));
    expect(p.lowest?.minor, 999);
    expect(p.highest?.minor, 1450);
    expect(p.reviewNote, 'Add a clearer photo');
    expect(p.fromKinanCatalogue, isTrue);
    expect(p.imageUrl, isNull);
  });

  test('earnings: balances, ledger and payouts', () {
    final e = SellerEarningsRepositoryImpl.decode(JsonReader(earnings()));
    expect(e.balance.available.minor, 2550);
    expect(e.balance.canWithdraw, isTrue);
    expect(e.entries.single.gross.minor, 1950);
    expect(e.entries.single.commission.minor, 225);
    expect(e.entries.single.cost.minor, 500);
    expect(e.entries.single.net.minor, 1225);
    expect(e.payouts.single.status, 'paid');
  });

  test('shop status, terms and verification', () {
    final s = SellerAuthRepositoryImpl.decodeShop(
      JsonReader(shop(status: 'pending', termsOk: false, verification: {'state': 'rejected', 'reason': 'Blurry'})),
    );
    expect(s.status, ShopStatus.pending);
    expect(s.termsOk, isFalse);
    expect(s.needsVerification, isTrue);
    expect(s.verificationReason, 'Blurry');
  });

  test('only seller, Kinan store and owner accounts may use the app', () {
    expect(SellerAuthRepositoryImpl.account(sellerUser()).isSeller, isTrue);
    expect(SellerAuthRepositoryImpl.account(sellerUser(role: 'kinan_store')).isSeller, isTrue);
    expect(SellerAuthRepositoryImpl.account(sellerUser(role: 'customer')).isSeller, isFalse);
    expect(SellerAuthRepositoryImpl.account(sellerUser(mustChange: true)).mustChangePassword, isTrue);
  });

  test('stats: days in order, conversion may be missing, money in minor units', () {
    final st = SellerStatsRepositoryImpl.decode(JsonReader(stats()));
    expect(st.perDay.map((d) => d.$1), ['2026-12-01', '2026-12-02']);
    expect(st.revenue.minor, 5997);
    expect(st.products.first.conversion, 3);
    expect(st.products.last.conversion, isNull);
  });

  test('shop settings fields are read and written with the website names', () {
    final s = SellerAuthRepositoryImpl.decodeShop(JsonReader(shop()));
    expect(s.returnPolicy, 'Returns within 7 days if damaged.');
    expect(s.defaultMarkupPct, 30);
    expect(s.commissionPct, 8);
    expect(const ShopSettings(shopName: ' A ', description: 'd', returnPolicy: 'r', defaultMarkupPct: 12.5).toJson(), {
      'shop_name': 'A',
      'description': 'd',
      'return_policy': 'r',
      'default_markup_pct': 12.5,
    });
  });

  test('order messages: own replies are marked, times are UTC epoch milliseconds', () {
    final mine = SellerOrdersRepositoryImpl.decodeMessage(
      const JsonReader({'id': 'm2', 'from': 'seller', 'name': 'Shop', 'text': 'Hi', 'at': 1767225600000}),
    );
    expect(mine.fromSeller, isTrue);
    expect(mine.at, DateTime.utc(2026));
    final theirs = SellerOrdersRepositoryImpl.decodeMessage(const JsonReader({'id': 'm1', 'from': 'staff', 'text': 'Hello'}));
    expect(theirs.fromSeller, isFalse);
    expect(theirs.name, '');
    expect(theirs.at, isNull);
  });

  test('typed prices become minor units without floating point', () {
    expect(parsePrice('12', 'usd'), const Money(1200, 'USD'));
    expect(parsePrice(' 12.5 ', 'usd'), const Money(1250, 'USD'));
    expect(parsePrice('0,07', 'usd'), const Money(7, 'USD'));
    expect(parsePrice('19.99', 'usd'), const Money(1999, 'USD'));
    for (final bad in ['', '0', '0.00', '-1', '1.234', 'abc', '1e3']) {
      expect(parsePrice(bad, 'usd'), isNull, reason: bad);
    }
    expect(SellerProductsRepositoryImpl.major(const Money(1999, 'USD')), 19.99);
    expect(SellerProductsRepositoryImpl.major(const Money(1800, 'USD')), 18);
  });

  test('price editor: source, refresh and website edit route follow the website', () {
    ProductPrices decode(Map<String, dynamic> p, [Map<String, dynamic> cfg = const {}]) =>
        SellerProductsRepositoryImpl.decodePrices(JsonReader({'id': 'p1', 'skus': <Object>[], ...p}), JsonReader(cfg));
    expect(decode({'source': 'cj'}).canRefresh, isTrue);
    expect(decode({'source': 'aliexpress', 'ae_product_id': '1'}).canRefresh, isFalse, reason: 'import off');
    expect(
      decode(
        {'source': 'aliexpress', 'ae_product_id': '1'},
        {
          'aliexpress': {'import': true},
        },
      ).canRefresh,
      isTrue,
    );
    expect(decode({'source': 'taobao'}).canRefresh, isFalse);
    expect(decode({'supplier_hidden': true, 'source': 'cj'}).canRefresh, isFalse);
    expect(decode({'source': 'manual'}).editsInApp, isTrue);
    expect(decode({'source': 'aliexpress'}).editsInApp, isTrue);
    expect(decode({}).editsInApp, isFalse);
    expect(decode({}).websiteEditPath, '/seller#/edit/p1');
    expect(decode({}).cnyRate, 7.2);
    final p = decode(
      {
        'skus': [
          {'mp_sku_id': 's', 'price': 10, 'cost_cny': 72},
        ],
      },
      {'cny_rate': 7.2},
    );
    expect(p.marginPct(p.options.single, const Money(1000, 'USD')), 0);
    expect(p.marginPct(p.options.single, const Money(1250, 'USD')), 20);
    expect(p.withMarkup(p.options.single, 25), const Money(1250, 'USD'));
    const loss = PriceOption(skuId: 'loss', label: null, price: Money(500, 'USD'), costCny: Money(3618, 'CNY'));
    expect(p.marginPct(loss, loss.price), 0);
    expect(p.withMarkup(p.options.single, 0.05), const Money(1001, 'USD'));
    expect(marginLevel(9), MarginLevel.low);
    expect(marginLevel(10), MarginLevel.fair);
    expect(marginLevel(25), MarginLevel.good);
  });

  test('statement periods match the website (UTC, month edges)', () {
    final jan = DateTime.utc(2027, 1, 15, 23, 30);
    expect(statementRange(StatementPeriod.thisMonth, jan), (DateTime.utc(2027, 1, 1), DateTime.utc(2027, 1, 15)));
    expect(statementRange(StatementPeriod.lastMonth, jan), (DateTime.utc(2026, 12, 1), DateTime.utc(2026, 12, 31)));
    expect(statementRange(StatementPeriod.last3Months, jan), (DateTime.utc(2026, 11, 1), DateTime.utc(2027, 1, 15)));
    expect(statementRange(StatementPeriod.thisYear, jan), (DateTime.utc(2027, 1, 1), DateTime.utc(2027, 1, 15)));
    expect(statementRange(StatementPeriod.lastMonth, DateTime.utc(2028, 3, 1)).$2, DateTime.utc(2028, 2, 29));
    expect(isoDay(DateTime.utc(2027, 3, 5)), '2027-03-05');
  });

  test('server status labels are translated like the website, unknown ones are shown as sent', () {
    final ar = lookupSellerLocalizations(const Locale('ar'));
    final en = lookupSellerLocalizations(const Locale('en'));
    expect(ar.configError, contains('إعدادات'));
    expect(serverLabel(ar, 'Delivered'), 'تم التوصيل');
    expect(serverLabel(ar, 'Shipped'), 'تم الشحن');
    expect(serverLabel(en, 'Delivered'), 'Delivered');
    expect(serverLabel(ar, 'Something new'), 'Something new');
  });

  test('order references keep left-to-right order inside Arabic text', () {
    expect(orderRefLabel('ord_qa000002bb'), '\u2066#000002BB\u2069');
  });
}
