// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:app_links/app_links.dart';
import 'package:flutter/foundation.dart';
import 'package:crypto/crypto.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// kinanseller://signin links, the end of "Continue with Google" in the browser (MainActivity.kt hands them over).
abstract interface class SignInLinks {
  /// The link the app was opened with, once.
  Future<Uri?> initialLink();
  Stream<Uri> get links;
}

class ChannelSignInLinks implements SignInLinks {
  final AppLinks? _ios = defaultTargetPlatform == TargetPlatform.iOS ? AppLinks() : null;
  ChannelSignInLinks() {
    _channel.setMethodCallHandler((call) async {
      final link = call.method == 'link' && call.arguments is String ? Uri.tryParse(call.arguments as String) : null;
      if (link != null) _links.add(link);
    });
  }

  static const _channel = MethodChannel('shop.kinan.seller/signin');
  final _links = StreamController<Uri>.broadcast();

  @override
  Future<Uri?> initialLink() async {
    try {
      if (_ios != null) return await _ios.getInitialLink();
      final s = await _channel.invokeMethod<String>('initialLink');
      return s == null ? null : Uri.tryParse(s);
    } on MissingPluginException {
      return null;
    }
  }

  @override
  Stream<Uri> get links => _ios?.uriLinkStream ?? _links.stream;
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
