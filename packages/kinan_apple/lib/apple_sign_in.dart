// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart' show TargetPlatform, defaultTargetPlatform;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

/// What the server needs from Apple (`POST /api/auth/apple`, src/nativeAuth.js).
class AppleCredential {
  const AppleCredential({required this.identityToken, required this.rawNonce, this.authorizationCode, this.name});
  final String identityToken;

  /// Apple only ever sees its SHA-256; the server hashes this and compares, so a stolen token cannot be used again.
  final String rawNonce;

  /// Lets the server revoke the authorisation when the customer deletes the account.
  final String? authorizationCode;

  /// Apple gives the name to the app, on the first authorisation only.
  final String? name;

  Map<String, Object> toJson(String lang) => {
    'identity_token': identityToken,
    'nonce': rawNonce,
    'authorization_code': ?authorizationCode,
    'name': ?name,
    'lang': lang,
  };
}

/// The system sheet. Overridden in tests.
abstract interface class AppleSignIn {
  Future<bool> isAvailable();

  /// Null when the person closes the sheet.
  Future<AppleCredential?> request();
}

class SystemAppleSignIn implements AppleSignIn {
  const SystemAppleSignIn();

  @override
  Future<bool> isAvailable() => SignInWithApple.isAvailable();

  @override
  Future<AppleCredential?> request() async {
    final random = Random.secure();
    final raw = base64Url.encode(List<int>.generate(32, (_) => random.nextInt(256))).replaceAll('=', '');
    try {
      final c = await SignInWithApple.getAppleIDCredential(
        scopes: [AppleIDAuthorizationScopes.email, AppleIDAuthorizationScopes.fullName],
        nonce: sha256.convert(utf8.encode(raw)).toString(),
      );
      final token = c.identityToken;
      if (token == null || token.isEmpty) throw const FormatException('Apple sent no identity token');
      final name = [c.givenName, c.familyName].whereType<String>().map((s) => s.trim()).where((s) => s.isNotEmpty).join(' ');
      return AppleCredential(
        identityToken: token,
        rawNonce: raw,
        authorizationCode: c.authorizationCode.isEmpty ? null : c.authorizationCode,
        name: name.isEmpty ? null : name,
      );
    } on SignInWithAppleAuthorizationException catch (e) {
      if (e.code == AuthorizationErrorCode.canceled) return null;
      rethrow;
    }
  }
}

final appleSignInProvider = Provider<AppleSignIn>((ref) => const SystemAppleSignIn());

/// This app's bundle id, as registered at Apple.
final appleBundleIdProvider = Provider<String>((ref) => throw StateError('Override appleBundleIdProvider'));

/// The system sheet is offered on iOS only (the plugin says yes on Android too; there [AppleSignInButton.inBrowser] is used), and only
/// once the server accepts this app (`apple_apps` in `/api/config/public`): never a button that can only fail.
final appleOfferedProvider = FutureProvider.autoDispose<bool>((ref) async {
  if (defaultTargetPlatform != TargetPlatform.iOS) return false;
  final sheet = ref.watch(appleSignInProvider);
  final api = ref.watch(apiClientProvider);
  final id = ref.watch(appleBundleIdProvider);
  if (!await sheet.isAvailable()) return false;
  final config = await api.get<Map<String, dynamic>>('config/public');
  final apps = config['apple_apps'];
  return apps is List && apps.contains(id);
});

/// "Continue with Apple", above Google with the same size and weight (App Store Guideline 4.8). Takes no room while it
/// is not offered.
class AppleSignInButton extends ConsumerStatefulWidget {
  const AppleSignInButton({
    super.key,
    required this.label,
    required this.variant,
    required this.signIn,
    required this.onError,
    this.padding = EdgeInsets.zero,
    this.enabled = true,
    this.inBrowser,
  });

  final String label;
  final KButtonVariant variant;

  /// Trades the credential for a Kinan session.
  final Future<void> Function(AppleCredential credential) signIn;

  /// Null when a new try starts.
  final ValueChanged<Object?> onError;
  final EdgeInsetsGeometry padding;
  final bool enabled;

  /// Android: opens Apple's page in the browser, where the server offers it; the sign-in ends with the link back. Null: not
  /// offered. Never used on iOS, which has the system sheet.
  final Future<void> Function()? inBrowser;

  @override
  ConsumerState<AppleSignInButton> createState() => _AppleSignInButtonState();
}

class _AppleSignInButtonState extends ConsumerState<AppleSignInButton> {
  bool _busy = false;

  Future<void> Function()? get _browser => defaultTargetPlatform == TargetPlatform.iOS ? null : widget.inBrowser;

  Future<void> _start() async {
    setState(() => _busy = true);
    widget.onError(null);
    try {
      if (_browser case final open?) return await open();
      final credential = await ref.read(appleSignInProvider).request();
      if (credential != null) await widget.signIn(credential);
    } catch (e) {
      if (mounted) widget.onError(e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_browser == null && ref.watch(appleOfferedProvider).value != true) return const SizedBox.shrink();
    return Padding(
      padding: widget.padding,
      child: KButton(
        key: const Key('signin.apple'),
        label: widget.label,
        variant: widget.variant,
        leading: Icon(
          Icons.apple,
          size: 20,
          color: switch (widget.variant) {
            KButtonVariant.google => const Color(0xFF1F1F1F),
            KButtonVariant.danger => context.k.bad,
            _ => context.k.ink,
          },
        ),
        block: true,
        busy: _busy,
        onPressed: _busy || !widget.enabled ? null : _start,
      ),
    );
  }
}
