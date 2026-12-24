// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// kinanseller://signin links, the end of "Continue with Google" in the browser, on Android and iOS.
abstract interface class SignInLinks {
  /// Every link that opens the app, including the one that started it.
  Stream<Uri> get links;
}

class DeviceSignInLinks implements SignInLinks {
  const DeviceSignInLinks(this.links);
  @override
  final Stream<Uri> links;
}

/// PKCE (RFC 7636): the verifier stays in the Keychain / Keystore for the 10 minutes a Google sign-in may take (the
/// phone may close the app while the browser is open); the server only ever sees its SHA-256. Taken once.
class PkceStore {
  PkceStore([FlutterSecureStorage? storage])
    : _storage = storage ?? const FlutterSecureStorage(iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device));

  final FlutterSecureStorage _storage;
  static const key = 'kinan_seller_google_pkce';
  static const lifetime = Duration(minutes: 10);

  /// A new verifier; returns its S256 challenge.
  Future<String> start({DateTime? now}) async {
    final r = Random.secure();
    final verifier = base64Url.encode(List<int>.generate(32, (_) => r.nextInt(256))).replaceAll('=', '');
    await _storage.write(key: key, value: jsonEncode({'v': verifier, 'at': (now ?? DateTime.now()).millisecondsSinceEpoch}));
    return challengeFor(verifier);
  }

  static String challengeFor(String verifier) => base64Url.encode(sha256.convert(ascii.encode(verifier)).bytes).replaceAll('=', '');

  /// The verifier, if a sign-in started less than 10 minutes ago; it is removed either way.
  Future<String?> take({DateTime? now}) async {
    try {
      final raw = await _storage.read(key: key);
      await clear();
      if (raw == null) return null;
      final m = jsonDecode(raw) as Map<String, dynamic>;
      final at = DateTime.fromMillisecondsSinceEpoch(m['at'] as int);
      return (now ?? DateTime.now()).difference(at) <= lifetime ? m['v'] as String : null;
    } catch (_) {
      return null;
    }
  }

  Future<void> clear() => _storage.delete(key: key);
}
