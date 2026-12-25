// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/network/interceptors/auth_interceptor.dart';

/// The person confirmed who they are with another account than the signed-in one. Nothing changed.
class DifferentAccount implements Exception {
  const DifferentAccount();
}

/// Counts sign-ins that ended through the browser, so the deletion screen knows that the person came back confirmed (the
/// browser state is "idle" both then and after they closed Google's page).
final identityConfirmedProvider = NotifierProvider<IdentityConfirmed, int>(IdentityConfirmed.new);

class IdentityConfirmed extends Notifier<int> {
  @override
  int build() => 0;
  void confirmed() => state++;
}

/// What stands between the customer and deletion (`GET buyer/account/delete`, src/services/accounts/account.js).
class DeletionCheck {
  const DeletionCheck({
    required this.openOrders,
    required this.openReturns,
    required this.refund,
    required this.needsPassword,
    required this.canDelete,
  });

  factory DeletionCheck.fromJson(Map<String, dynamic> j) {
    final orders = j['open_orders'], returns = j['open_returns'], balance = j['wallet_balance'];
    return DeletionCheck(
      openOrders: (orders is List && orders.isNotEmpty) || j['open_libya_orders'] == true,
      openReturns: returns is num && returns > 0,
      refund: Money.fromMajor(balance is num ? balance : 0, j['currency'] is String ? j['currency'] as String : ''),
      needsPassword: j['needs_password'] == true,
      canDelete: j['can_delete'] == true,
    );
  }

  final bool openOrders, openReturns;

  /// Refunds not used yet, lost with the account.
  final Money refund;

  /// False (Apple and Google accounts): confirm by signing in again.
  final bool needsPassword;
  final bool canDelete;
}

const _path = 'buyer/account/delete';

final deletionCheckProvider = FutureProvider.autoDispose<DeletionCheck>(
  (ref) async => DeletionCheck.fromJson(await ref.watch(apiClientProvider).get<Map<String, dynamic>>(_path)),
  retry: (_, _) => null,
);

final deleteAccountProvider = Provider<Future<void> Function({String? password, required bool forfeitRefund})>((ref) {
  final api = ref.watch(apiClientProvider);
  return ({password, required forfeitRefund}) => api.post<dynamic>(
    _path,
    data: {'confirm': 'DELETE', 'password': ?password, if (forfeitRefund) 'forfeit_wallet': true},
    // A 401 here means "wrong password" or "sign in again": it must not sign the customer out.
    options: Options(extra: {AuthInterceptor.authIsCredentialCheck: true}),
  );
});
