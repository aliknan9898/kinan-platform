// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/session/auth_state.dart';
import '../../../core/storage/local_data_eraser.dart';
import '../../../core/storage/local_data_wiper.dart';
import '../../auth/domain/auth_failure.dart';
import '../../auth/domain/reauth_proof.dart';
import 'account_deletion_repository.dart';

/// Result of [AccountDeletionService.deleteAccount]. Only [DeletionSucceeded] (and [DeletionSessionEnded]) wipe the
/// phone; every other outcome leaves the session and local data exactly as they were.
sealed class DeletionOutcome {
  const DeletionOutcome();
}

final class DeletionSucceeded extends DeletionOutcome {
  const DeletionSucceeded({this.wipeFailures = const []});

  /// Local wipe steps that failed (each was still attempted). Empty in the normal case.
  final List<String> wipeFailures;
}

/// The server no longer accepts this session (it may already be deleted, e.g. after a lost answer). The phone is
/// wiped and returns to guest; the customer can sign in to check.
final class DeletionSessionEnded extends DeletionOutcome {
  const DeletionSessionEnded();
}

enum DeletionRefusal {
  /// The customer cancelled the Apple / Google sheet.
  cancelled,
  wrongPassword,

  /// Accounts without a password: sign in again (session older than 15 minutes).
  reauthRequired,

  /// Re-authentication returned a different account.
  accountMismatch,
  openOrders,
  openReturns,

  /// Refund balance left: confirm giving it up (forfeitRefundBalance).
  refundBalance,

  /// The owner / staff account cannot be deleted from the app.
  notAllowed,
  notSignedIn,

  /// Offline / timeout / server error. For a lost answer the deletion MAY have happened: the screen asks the
  /// customer to try again (a second request on a deleted account ends as [DeletionSessionEnded]).
  failed,
}

final class DeletionRefused extends DeletionOutcome {
  const DeletionRefused(this.reason, [this.message]);
  final DeletionRefusal reason;

  /// Backend text, already written for customers, when there is one.
  final String? message;
}

/// In-app account deletion (App Store 5.1.1(v), Google Play account-deletion policy).
///
///  1. the customer proves ownership again ([ReauthProof]; Apple / Google / phone must return the SAME account);
///  2. `POST buyer/account/delete {confirm: "DELETE", password?, forfeit_wallet?}` — the server deletes the profile,
///     addresses, sessions, Apple link, saved cards, wishlist, cart and push devices, and keeps the order records UK law
///     requires;
///  3. on success EVERY local trace is wiped (tokens, profile, cart, push token, Google SDK account) and the app
///     returns to the guest home state.
class AccountDeletionService {
  AccountDeletionService({
    required AccountDeletionRepository repository,
    required Future<void> Function(ReauthProof proof, String expectedUserId) reauthenticate,
    required this._currentUser,
    required this._erasers,
    required this._onWiped,
  }) : _repo = repository,
       _reauth = reauthenticate;

  final AccountDeletionRepository _repo;
  final Future<void> Function(ReauthProof, String) _reauth;
  final SessionUser? Function() _currentUser;
  final List<LocalDataEraser> _erasers;
  final void Function() _onWiped;

  Future<DeletionEligibility> check() => _repo.check();

  Future<DeletionOutcome> deleteAccount({required ReauthProof proof, bool forfeitRefundBalance = false}) async {
    final user = _currentUser();
    if (user == null) return const DeletionRefused(DeletionRefusal.notSignedIn);
    try {
      await _reauth(proof, user.id);
    } on AuthFailure catch (e) {
      return DeletionRefused(switch (e.kind) {
        AuthFailureKind.cancelled => DeletionRefusal.cancelled,
        AuthFailureKind.accountMismatch => DeletionRefusal.accountMismatch,
        AuthFailureKind.invalidCredentials => DeletionRefusal.reauthRequired,
        _ => DeletionRefusal.failed,
      }, e.message);
    }
    try {
      await _repo.delete(password: proof is PasswordProof ? proof.password : null, forfeitRefundBalance: forfeitRefundBalance);
    } on AccountDeletionException catch (e) {
      if (e.offline) return DeletionRefused(DeletionRefusal.failed, e.message);
      final reason = switch (e.code) {
        'bad_password' => DeletionRefusal.wrongPassword,
        'reauth' => DeletionRefusal.reauthRequired,
        'open_orders' => DeletionRefusal.openOrders,
        'open_returns' => DeletionRefusal.openReturns,
        'wallet_balance' => DeletionRefusal.refundBalance,
        _ when e.status == 403 => DeletionRefusal.notAllowed,
        _ => null,
      };
      if (reason != null) return DeletionRefused(reason, e.message);
      if (e.status == 401) {
        await _wipe();
        return const DeletionSessionEnded();
      }
      return DeletionRefused(DeletionRefusal.failed, e.message);
    }
    return DeletionSucceeded(wipeFailures: await _wipe());
  }

  Future<List<String>> _wipe() async {
    final failed = await wipeLocalData(_erasers);
    _onWiped();
    return failed;
  }
}
