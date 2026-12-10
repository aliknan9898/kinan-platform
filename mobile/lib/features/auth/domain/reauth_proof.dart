// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// How the customer proves, right now, that they own the signed-in account (before account deletion).
sealed class ReauthProof {
  const ReauthProof();
}

/// Accounts with a password: the password travels in the deletion request itself and the backend checks it.
final class PasswordProof extends ReauthProof {
  const PasswordProof(this.password);
  final String password;
  @override
  String toString() => 'PasswordProof(***)';
}

/// Accounts without a password (Apple / Google / phone sign-in): a fresh sign-in with the same account gives a new
/// session, which the backend accepts for 15 minutes (`RECENT_SIGN_IN`).
final class AppleProof extends ReauthProof {
  const AppleProof();
}

final class GoogleProof extends ReauthProof {
  const GoogleProof();
}

final class PhoneCodeProof extends ReauthProof {
  const PhoneCodeProof({required this.phone, required this.code});
  final String phone;
  final String code;
  @override
  String toString() => 'PhoneCodeProof(***)';
}
