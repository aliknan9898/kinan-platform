// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// What stands between the customer and deletion (`GET buyer/account/delete`). Shown before asking to confirm.
class DeletionEligibility {
  const DeletionEligibility({
    required this.openOrders,
    required this.openReturns,
    required this.refundBalanceMinor,
    required this.needsPassword,
    required this.canDelete,
  });

  /// Orders still on their way: deletion waits until they are delivered or cancelled.
  final int openOrders;
  final int openReturns;

  /// Refund balance (credit from refunds of physical-goods orders) that is lost on deletion unless used first (minor units of the store currency).
  final int refundBalanceMinor;

  /// True: confirm with the password. False (Apple / Google / phone accounts): confirm by signing in again.
  final bool needsPassword;
  final bool canDelete;
}

abstract interface class AccountDeletionRepository {
  Future<DeletionEligibility> check();

  /// Deletes the signed-in account. Throws [AccountDeletionException] with the backend's code on refusal.
  Future<void> delete({String? password, required bool forfeitRefundBalance});
}

class AccountDeletionException implements Exception {
  const AccountDeletionException({this.status, this.code, this.message, this.offline = false});
  final int? status;

  /// Backend codes: bad_password, reauth, open_orders, open_returns, wallet_balance.
  final String? code;
  final String? message;

  /// No answer (offline / timeout): the outcome on the server is unknown.
  final bool offline;
  @override
  String toString() => 'AccountDeletionException($status, $code)';
}
