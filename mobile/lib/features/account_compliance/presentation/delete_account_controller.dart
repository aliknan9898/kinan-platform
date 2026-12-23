// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/di/providers.dart';
import '../../auth/auth_module.dart';
import '../../auth/domain/auth_failure.dart';
import '../../auth/domain/reauth_proof.dart';
import '../account_compliance_module.dart';
import '../domain/account_deletion_repository.dart';
import '../domain/account_deletion_service.dart';

final deletionEligibilityProvider = FutureProvider.autoDispose<DeletionEligibility>(
  (ref) => ref.watch(accountDeletionServiceProvider).check(),
);

final appleAvailableProvider = FutureProvider.autoDispose<bool>((ref) => ref.watch(authRepositoryProvider).appleAvailable());

class DeleteAccountUi {
  const DeleteAccountUi({this.busy = false, this.outcome, this.codeSent = false, this.codeError});
  final bool busy;
  final DeletionOutcome? outcome;
  final bool codeSent;
  final String? codeError;
}

final deleteAccountControllerProvider = NotifierProvider.autoDispose<DeleteAccountController, DeleteAccountUi>(DeleteAccountController.new);

class DeleteAccountController extends Notifier<DeleteAccountUi> {
  @override
  DeleteAccountUi build() => const DeleteAccountUi();

  /// One deletion at a time; a second tap while busy is ignored (no double POST).
  Future<void> delete(ReauthProof proof, {required bool forfeitRefundBalance}) async {
    if (state.busy) return;
    state = DeleteAccountUi(busy: true, codeSent: state.codeSent);
    final outcome = await ref.read(accountDeletionServiceProvider).deleteAccount(proof: proof, forfeitRefundBalance: forfeitRefundBalance);
    if (!ref.mounted) return;
    state = DeleteAccountUi(outcome: outcome, codeSent: state.codeSent);
  }

  /// Phone-only accounts: text a code to confirm (the backend accepts only numbers of enabled countries).
  Future<void> sendCode(String phone) async {
    try {
      await ref.read(authRepositoryProvider).startPhoneSignIn(phone: phone, lang: ref.read(appLanguageProvider));
      if (ref.mounted) state = DeleteAccountUi(codeSent: true, outcome: state.outcome);
    } on AuthFailure catch (e) {
      if (ref.mounted) state = DeleteAccountUi(codeError: e.message ?? '', outcome: state.outcome);
    }
  }
}
