// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/session/auth_state.dart';
import 'reauth_proof.dart';

/// Sign-in for customers. Every method that returns a [SessionUser] has stored the new session's tokens in the
/// secure token store before it returns. Failures are [AuthFailure]s.
///
/// "OTP" is the phone text-message code: the backend has no e-mail code login (see docs/API_CONTRACT.md).
abstract interface class AuthRepository {
  Future<SessionUser> signInWithEmail({required String email, required String password});

  /// Creates a buyer account, then signs in (the backend's register answer carries no session). When the server wants the
  /// address proved it throws [AuthFailureKind.emailCodeRequired]: [sendEmailCode], then again with the [code].
  Future<SessionUser> register({required String email, required String password, required String name, String? code});
  Future<void> sendEmailCode({required String email, required String lang});

  /// Sends a 6-digit code by SMS (WhatsApp codes: `WhatsAppSignInScreen` in packages/kinan_account). Only for countries the backend enables (`PHONE_LOGIN_PREFIXES`).
  Future<void> startPhoneSignIn({required String phone, required String lang});
  Future<SessionUser> verifyPhoneCode({required String phone, required String code, String? name});

  Future<SessionUser> signInWithApple({required String lang});
  Future<SessionUser> signInWithGoogle({required String lang});

  /// Ends a sign-in in the phone's browser (Google, Facebook or Apple).
  Future<SessionUser> signInWithBrowserCode({required String code, required String verifier});

  /// Whether Sign in with Apple can be offered on this device (iOS 13+ / macOS).
  Future<bool> appleAvailable();

  /// `GET me` with the stored session. A 401 ends the session through the AuthInterceptor.
  Future<SessionUser> currentUser();

  /// Proves ownership of [expectedUserId] again. For [PasswordProof] this does nothing (the password is sent with the
  /// protected request), nor for [FreshSessionProof]. For Apple / Google / phone / the browser it signs in again and keeps the new session ONLY if it belongs to
  /// [expectedUserId]; otherwise that session is logged out and [AuthFailureKind.accountMismatch] is thrown.
  Future<void> reauthenticate(ReauthProof proof, {required String expectedUserId, required String lang});

  /// Ends the session on the server (best effort). Local data is wiped by the caller.
  Future<void> signOutRemote();

  /// Signs out of the Google SDK on this device (local only).
  Future<void> signOutProviders();
}
