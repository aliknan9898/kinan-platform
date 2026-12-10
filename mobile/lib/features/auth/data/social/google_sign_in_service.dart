// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:google_sign_in/google_sign_in.dart';

import '../../domain/auth_failure.dart';

abstract interface class GoogleSignInService {
  /// A Google ID token whose audience is the backend's client (`POST auth/google/native {id_token}`).
  /// Throws [AuthFailure] (`cancelled` when the customer closes the sheet).
  Future<String> idToken();
  Future<void> signOut();
}

/// google_sign_in 7.x. Client IDs are PUBLIC values passed as build defines (never secrets):
///  * `GOOGLE_SERVER_CLIENT_ID` — the web client ID the backend verifies tokens against (Android + iOS);
///  * `GOOGLE_IOS_CLIENT_ID` — the iOS client ID (iOS only; its reversed form is also the URL scheme in Info.plist).
class PluginGoogleSignInService implements GoogleSignInService {
  PluginGoogleSignInService({String? serverClientId, String? iosClientId, GoogleSignIn? instance})
    : _serverClientId = serverClientId ?? const String.fromEnvironment('GOOGLE_SERVER_CLIENT_ID'),
      _iosClientId = iosClientId ?? const String.fromEnvironment('GOOGLE_IOS_CLIENT_ID'),
      _google = instance ?? GoogleSignIn.instance;

  final String _serverClientId;
  final String _iosClientId;
  final GoogleSignIn _google;
  Future<void>? _init;

  Future<void> _ready() => _init ??= _google.initialize(
    serverClientId: _serverClientId.isEmpty ? null : _serverClientId,
    clientId: _iosClientId.isEmpty ? null : _iosClientId,
  );

  @override
  Future<String> idToken() async {
    if (_serverClientId.isEmpty) throw const AuthFailure(AuthFailureKind.notAvailable);
    try {
      await _ready();
      if (!_google.supportsAuthenticate()) throw const AuthFailure(AuthFailureKind.notAvailable);
      final account = await _google.authenticate();
      final token = account.authentication.idToken;
      if (token == null || token.isEmpty) throw const AuthFailure(AuthFailureKind.invalidCredentials);
      return token;
    } on GoogleSignInException catch (e) {
      throw AuthFailure(e.code == GoogleSignInExceptionCode.canceled ? AuthFailureKind.cancelled : AuthFailureKind.invalidCredentials);
    }
  }

  @override
  Future<void> signOut() async {
    if (_serverClientId.isEmpty) return; // Google sign-in is not configured on this build
    await _ready(); // the SDK may hold an account from an earlier run of the app
    await _google.signOut();
  }
}
