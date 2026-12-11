// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

import '../../../core/error/api_exception.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/interceptors/auth_interceptor.dart';
import '../domain/account_deletion_repository.dart';

/// Backend: `GET / POST buyer/account/delete` (relative to API_PREFIX). The product brief named
/// `DELETE /api/v1/account/me`; that route does not exist — the path lives here only, so a future backend alias is a
/// one-line change (see docs/API_CONTRACT.md).
class AccountDeletionRepositoryImpl implements AccountDeletionRepository {
  AccountDeletionRepositoryImpl(this._api);
  static const path = 'buyer/account/delete';
  final ApiClient _api;

  @override
  Future<DeletionEligibility> check() async {
    final r = await _api.get<Map<String, dynamic>>(path);
    final open = r['open_orders'];
    final returns = r['open_returns'];
    // The backend's field names (`wallet_balance`, `forfeit_wallet`) are kept on the wire; the app calls it the
    // customer's refund balance (credit left from refunds of physical-goods orders).
    final balance = r['wallet_balance'];
    return DeletionEligibility(
      openOrders: open is List ? open.length : (open is num ? open.toInt() : 0),
      openReturns: returns is num ? returns.toInt() : 0,
      refundBalanceMinor: balance is num ? (balance * 100).round() : 0,
      needsPassword: r['needs_password'] == true,
      canDelete: r['can_delete'] == true,
    );
  }

  @override
  Future<void> delete({String? password, required bool forfeitRefundBalance}) async {
    try {
      await _api.post<dynamic>(
        path,
        data: {'confirm': 'DELETE', 'password': ?password, if (forfeitRefundBalance) 'forfeit_wallet': true},
        // A 401 here means "wrong password" / "sign in again" — it must not sign the customer out.
        options: Options(extra: {AuthInterceptor.authIsCredentialCheck: true}),
      );
    } on ApiException catch (e) {
      final offline = e.kind == ApiErrorKind.network || e.kind == ApiErrorKind.timeout;
      throw AccountDeletionException(status: e.statusCode, code: e.code, message: e.message, offline: offline);
    }
  }
}
