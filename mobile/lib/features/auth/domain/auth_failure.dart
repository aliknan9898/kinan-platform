// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

enum AuthFailureKind {
  /// The customer closed the Apple / Google sheet. Not an error: show nothing.
  cancelled,

  /// Wrong e-mail / password / code, or the provider token was refused.
  invalidCredentials,

  /// The method is not configured on this build or server (e.g. Google client IDs missing, backend 503).
  notAvailable,
  rateLimited,
  network,

  /// Re-authentication returned a DIFFERENT account than the one signed in (account deletion safety check).
  accountMismatch,

  /// The server asks for the code sent to the new account's e-mail address (`SIGNUP_EMAIL_CODE` on the server).
  emailCodeRequired,
  server,
}

/// The only error the auth repository throws. [message] is the backend's customer-facing text when there is one.
class AuthFailure implements Exception {
  const AuthFailure(this.kind, [this.message]);
  final AuthFailureKind kind;
  final String? message;
  @override
  String toString() => 'AuthFailure($kind)';
}
