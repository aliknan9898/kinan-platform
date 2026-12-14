// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_seller/features/auth/data/seller_auth_repository_impl.dart';
import 'package:kinan_seller/features/auth/domain/seller_account.dart';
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
}
