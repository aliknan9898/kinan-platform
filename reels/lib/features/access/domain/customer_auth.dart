// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/session/auth_state.dart';

/// Signed in, but with a seller or staff account: Reels is for customers.
class NotACustomer implements Exception {
  const NotACustomer();
}

abstract interface class CustomerAuthRepository {
  Future<SessionUser> signIn(String email, String password);

  /// [sameAs]: the id of the account already signed in, confirming who they are; another account is refused.
  Future<SessionUser> signInWithGoogleCode(String code, String verifier, {String? sameAs});
  Future<SessionUser> signInWithApple(AppleCredential credential, String lang, {String? sameAs});
  Future<SessionUser?> restore();
  Future<void> signOut();
}
