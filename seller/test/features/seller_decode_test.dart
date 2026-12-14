// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_seller/features/auth/data/seller_auth_repository_impl.dart';
import 'package:kinan_seller/features/auth/domain/seller_account.dart';
import 'package:kinan_seller/features/dashboard/data/seller_stats_repository_impl.dart';
import 'package:kinan_seller/features/earnings/domain/statement_period.dart';
import 'package:kinan_seller/features/earnings/data/seller_earnings_repository_impl.dart';
import 'package:kinan_seller/features/orders/data/seller_orders_repository_impl.dart';
import 'package:kinan_seller/features/products/data/seller_products_repository_impl.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../support/fixtures.dart';

void main() {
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
    expect(o.revenue.currency, 'USD');
    expect(o.itemCount, 2);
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

  test('statement periods match the website (UTC, month edges)', () {
    final jan = DateTime.utc(2027, 1, 15, 23, 30);
    expect(statementRange(StatementPeriod.thisMonth, jan), (DateTime.utc(2027, 1, 1), DateTime.utc(2027, 1, 15)));
    expect(statementRange(StatementPeriod.lastMonth, jan), (DateTime.utc(2026, 12, 1), DateTime.utc(2026, 12, 31)));
    expect(statementRange(StatementPeriod.last3Months, jan), (DateTime.utc(2026, 11, 1), DateTime.utc(2027, 1, 15)));
    expect(statementRange(StatementPeriod.thisYear, jan), (DateTime.utc(2027, 1, 1), DateTime.utc(2027, 1, 15)));
    expect(statementRange(StatementPeriod.lastMonth, DateTime.utc(2028, 3, 1)).$2, DateTime.utc(2028, 2, 29));
    expect(isoDay(DateTime.utc(2027, 3, 5)), '2027-03-05');
  });
}
