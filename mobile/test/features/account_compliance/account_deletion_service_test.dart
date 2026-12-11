// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/storage/local_data_eraser.dart';
import 'package:kinan_shop/features/account_compliance/domain/account_deletion_repository.dart';
import 'package:kinan_shop/features/account_compliance/domain/account_deletion_service.dart';
import 'package:kinan_shop/features/auth/domain/auth_failure.dart';
import 'package:kinan_shop/features/auth/domain/reauth_proof.dart';

class FakeRepo implements AccountDeletionRepository {
  AccountDeletionException? error;
  final calls = <({String? password, bool forfeit})>[];
  @override
  Future<DeletionEligibility> check() async =>
      const DeletionEligibility(openOrders: 0, openReturns: 0, refundBalanceMinor: 0, needsPassword: true, canDelete: true);
  @override
  Future<void> delete({String? password, required bool forfeitRefundBalance}) async {
    calls.add((password: password, forfeit: forfeitRefundBalance));
    if (error != null) throw error!;
  }
}

void main() {
  const me = SessionUser(id: 'u1', email: 'a@example.test', name: 'A', role: 'buyer');
  late FakeRepo repo;
  late List<String> erased;
  late int guestCalls;
  late List<(ReauthProof, String)> reauths;
  AuthFailure? reauthError;
  late Set<String> failingSteps;

  AccountDeletionService svc({SessionUser? user = me}) => AccountDeletionService(
    repository: repo,
    reauthenticate: (p, id) async {
      reauths.add((p, id));
      if (reauthError != null) throw reauthError!;
    },
    currentUser: () => user,
    erasers: [
      for (final n in ['tokens', 'profile', 'push', 'cart', 'google_sdk'])
        CallbackEraser(n, () async {
          if (failingSteps.contains(n)) throw StateError('broken $n');
          erased.add(n);
        }),
    ],
    onWiped: () => guestCalls++,
  );

  setUp(() {
    repo = FakeRepo();
    erased = [];
    guestCalls = 0;
    reauths = [];
    reauthError = null;
    failingSteps = {};
  });

  test('success: the password goes to the server once, every local store is wiped, the app returns to guest', () async {
    final out = await svc().deleteAccount(proof: const PasswordProof('pw'), forfeitRefundBalance: true);
    expect(out, isA<DeletionSucceeded>());
    expect((out as DeletionSucceeded).wipeFailures, isEmpty);
    expect(repo.calls.single, (password: 'pw', forfeit: true));
    expect(erased, ['tokens', 'profile', 'push', 'cart', 'google_sdk']);
    expect(guestCalls, 1);
  });

  test('a failing wipe step does not stop the others; the failure is reported', () async {
    failingSteps = {'profile'};
    final out = await svc().deleteAccount(proof: const PasswordProof('pw')) as DeletionSucceeded;
    expect(out.wipeFailures, ['profile']);
    expect(erased, ['tokens', 'push', 'cart', 'google_sdk']);
    expect(guestCalls, 1);
  });

  test('wrong password: refused, NOTHING wiped, session kept', () async {
    repo.error = const AccountDeletionException(status: 401, code: 'bad_password', message: 'Your password is not correct');
    final out = await svc().deleteAccount(proof: const PasswordProof('nope'));
    expect((out as DeletionRefused).reason, DeletionRefusal.wrongPassword);
    expect(erased, isEmpty);
    expect(guestCalls, 0);
  });

  for (final (code, status, reason) in [
    ('reauth', 401, DeletionRefusal.reauthRequired),
    ('open_orders', 409, DeletionRefusal.openOrders),
    ('open_returns', 409, DeletionRefusal.openReturns),
    ('wallet_balance', 409, DeletionRefusal.refundBalance),
    (null, 403, DeletionRefusal.notAllowed),
    (null, 500, DeletionRefusal.failed),
  ]) {
    test('server refuses ($status $code): $reason, nothing wiped', () async {
      repo.error = AccountDeletionException(status: status, code: code, message: 'server text');
      final out = await svc().deleteAccount(proof: const PasswordProof('pw')) as DeletionRefused;
      expect(out.reason, reason);
      expect(erased, isEmpty);
      expect(guestCalls, 0);
    });
  }

  test('offline / lost answer: failed, nothing wiped (the customer retries)', () async {
    repo.error = const AccountDeletionException(offline: true);
    final out = await svc().deleteAccount(proof: const PasswordProof('pw')) as DeletionRefused;
    expect(out.reason, DeletionRefusal.failed);
    expect(erased, isEmpty);
  });

  test('401 without a code (session already gone, e.g. deleted by a lost earlier answer): wipe and go guest', () async {
    repo.error = const AccountDeletionException(status: 401);
    expect(await svc().deleteAccount(proof: const PasswordProof('pw')), isA<DeletionSessionEnded>());
    expect(erased, hasLength(5));
    expect(guestCalls, 1);
  });

  test('Apple / Google / phone accounts re-authenticate for THIS user first, then delete without a password', () async {
    final out = await svc().deleteAccount(proof: const AppleProof());
    expect(out, isA<DeletionSucceeded>());
    expect(reauths.single.$2, 'u1');
    expect(repo.calls.single.password, isNull);
  });

  test('re-auth returns another account: aborted before any delete call, nothing wiped', () async {
    reauthError = const AuthFailure(AuthFailureKind.accountMismatch);
    final out = await svc().deleteAccount(proof: const GoogleProof()) as DeletionRefused;
    expect(out.reason, DeletionRefusal.accountMismatch);
    expect(repo.calls, isEmpty);
    expect(erased, isEmpty);
  });

  test('customer cancels the Apple sheet: cancelled, no request, nothing wiped', () async {
    reauthError = const AuthFailure(AuthFailureKind.cancelled);
    final out = await svc().deleteAccount(proof: const AppleProof()) as DeletionRefused;
    expect(out.reason, DeletionRefusal.cancelled);
    expect(repo.calls, isEmpty);
  });

  test('not signed in: refused without any call', () async {
    final out = await svc(user: null).deleteAccount(proof: const PasswordProof('pw')) as DeletionRefused;
    expect(out.reason, DeletionRefusal.notSignedIn);
    expect(repo.calls, isEmpty);
  });
}
