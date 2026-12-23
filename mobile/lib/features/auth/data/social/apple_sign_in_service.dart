// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart' show TargetPlatform, defaultTargetPlatform;
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

import '../../domain/auth_failure.dart';

/// What the backend needs from Apple: `POST auth/apple {identity_token, nonce, name, authorization_code}`.
class AppleCredential {
  const AppleCredential({required this.identityToken, required this.rawNonce, this.authorizationCode, this.name});
  final String identityToken;

  /// The RAW nonce. Apple only ever saw its SHA-256; the backend hashes this and compares (replay protection).
  final String rawNonce;
  final String? authorizationCode;

  /// Apple gives the name only on the very first authorisation, to the app — never in the token.
  final String? name;
}

abstract interface class AppleSignInService {
  Future<bool> isAvailable();

  /// Throws [AuthFailure] (`cancelled` when the customer closes the sheet).
  Future<AppleCredential> signIn();
}

/// A random URL-safe nonce (32 bytes from a CSPRNG).
String generateNonce([Random? random]) {
  final r = random ?? Random.secure();
  return base64UrlEncode(List<int>.generate(32, (_) => r.nextInt(256))).replaceAll('=', '');
}

String sha256Hex(String input) => sha256.convert(utf8.encode(input)).toString();

class PluginAppleSignInService implements AppleSignInService {
  const PluginAppleSignInService();

  /// iOS only. The plugin answers `true` on Android too, but there it needs a web flow (Apple Services ID + redirect page)
  /// that KINAN does not have, so the button could only fail.
  @override
  Future<bool> isAvailable() async {
    if (defaultTargetPlatform != TargetPlatform.iOS) return false;
    try {
      return await SignInWithApple.isAvailable();
    } catch (_) {
      return false;
    }
  }

  @override
  Future<AppleCredential> signIn() async {
    final raw = generateNonce();
    try {
      final c = await SignInWithApple.getAppleIDCredential(
        scopes: [AppleIDAuthorizationScopes.email, AppleIDAuthorizationScopes.fullName],
        nonce: sha256Hex(raw),
      );
      final token = c.identityToken;
      if (token == null || token.isEmpty) throw const AuthFailure(AuthFailureKind.invalidCredentials);
      final name = [c.givenName, c.familyName].whereType<String>().where((s) => s.trim().isNotEmpty).join(' ');
      return AppleCredential(identityToken: token, rawNonce: raw, authorizationCode: c.authorizationCode, name: name.isEmpty ? null : name);
    } on SignInWithAppleAuthorizationException catch (e) {
      throw AuthFailure(e.code == AuthorizationErrorCode.canceled ? AuthFailureKind.cancelled : AuthFailureKind.invalidCredentials);
    } on SignInWithAppleNotSupportedException {
      throw const AuthFailure(AuthFailureKind.notAvailable);
    }
  }
}
