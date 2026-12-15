// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/seller_paths.dart';
import '../domain/seller_earnings.dart';

class SellerEarningsRepositoryImpl implements SellerEarningsRepository {
  SellerEarningsRepositoryImpl(this._api);
  final KinanApiClient _api;

  static Money _m(JsonReader r, String k, String currency) =>
      r.numOrNull(k) == null ? Money(0, currency.toUpperCase()) : r.moneyFromMajor(k, currency);

  static SellerBalance decodeBalance(JsonReader r) {
    final c = r.strOrNull('currency') ?? 'usd';
    return SellerBalance(
      pending: _m(r, 'pending', c),
      available: _m(r, 'available', c),
      requested: _m(r, 'requested', c),
      withdrawn: _m(r, 'withdrawn', c),
      minWithdrawal: _m(r, 'min_withdrawal', c),
    );
  }

  static SellerEarnings decode(JsonReader r) {
    final c = r.strOrNull('currency') ?? 'usd';
    return SellerEarnings(
      balance: decodeBalance(r),
      entries: [
        for (final e in r.objects('entries'))
          LedgerEntry(
            type: e.strOrNull('type') ?? '',
            status: e.strOrNull('status') ?? '',
            gross: _m(e, 'gross', e.strOrNull('currency') ?? c),
            commission: _m(e, 'commission', e.strOrNull('currency') ?? c),
            cost: _m(e, 'cost', e.strOrNull('currency') ?? c),
            net: _m(e, 'net', e.strOrNull('currency') ?? c),
            orderId: e.strOrNull('order_id'),
            at: e.timeOrNull('created_at'),
          ),
      ],
      payouts: [
        for (final p in r.objects('payouts'))
          Payout(
            status: p.strOrNull('status') ?? '',
            amount: _m(p, 'amount', p.strOrNull('currency') ?? c),
            at: p.timeOrNull('created_at'),
          ),
      ],
    );
  }

  @override
  Future<SellerEarnings> earnings() => _api.getObject(SellerPaths.earnings, decode);

  @override
  Future<List<int>> statement({required String from, required String to}) =>
      _api.bytes(Uri(path: SellerPaths.statement, queryParameters: {'from': from, 'to': to}).toString());
}
