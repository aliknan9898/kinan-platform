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
  Future<SessionUser> signInWithGoogleCode(String code, String verifier);
  Future<SessionUser> signInWithApple(AppleCredential credential, String lang);
  Future<SessionUser?> restore();
  Future<void> signOut();
}
