// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/session/auth_state.dart';

/// A signed-in Kinan account. While Kinan Ship is a staff preview, the server decides who may open it
/// (`enabledFor` in src/ship/quotes.js): the app never trusts the role on the phone for that.
class StaffAccount {
  const StaffAccount(this.user);
  final SessionUser user;
}

abstract interface class StaffAuthRepository {
  Future<StaffAccount> signIn(String email, String password);

  /// Ends a sign-in in the browser (Google, Facebook or Apple): the one-time code from the kinanship://signin link + this app's PKCE verifier.
  /// [sameAs]: the id of the account already signed in, confirming who they are; another account is refused.
  Future<StaffAccount> signInWithBrowserCode(String code, String verifier, {String? sameAs});
  Future<StaffAccount> signInWithApple(AppleCredential credential, String lang, {String? sameAs});
  Future<StaffAccount> signInWithPhoneCode(String phone, String code, String name, String lang, {String? sameAs});
  Future<StaffAccount?> restore();
  Future<void> signOut();
}
