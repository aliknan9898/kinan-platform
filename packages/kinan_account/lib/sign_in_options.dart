// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/foundation.dart' show TargetPlatform, defaultTargetPlatform;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_device/browser_sign_in.dart' show SignInProvider;

/// The sign-in choices the server has set up for this app (`app_signin` and `whatsapp_signin` in `/api/config/public`):
/// never a button that can only fail.
class SignInOptions {
  const SignInOptions({this.google = false, this.facebook = false, this.apple = false, this.whatsApp = false});

  factory SignInOptions.fromConfig(Map<String, dynamic> config, String app) {
    final by = config['app_signin'];
    bool offers(SignInProvider p) {
      final apps = by is Map ? by[p.name] : null;
      return apps is List && apps.contains(app);
    }

    return SignInOptions(
      google: offers(SignInProvider.google),
      facebook: offers(SignInProvider.facebook),
      apple: offers(SignInProvider.apple) && defaultTargetPlatform != TargetPlatform.iOS,
      whatsApp: config['whatsapp_signin'] == true,
    );
  }

  /// In the browser.
  final bool google, facebook;

  /// In the browser; false on iOS, which uses the system sheet.
  final bool apple;

  /// A 6-digit code sent on WhatsApp.
  final bool whatsApp;
}

/// The server's name for this app (`CUSTOMER_APPS` in src/googleAuth.js).
final customerAppProvider = Provider<String>((ref) => throw StateError('Override customerAppProvider'));

final signInOptionsProvider = FutureProvider.autoDispose<SignInOptions>((ref) async {
  final app = ref.watch(customerAppProvider);
  return SignInOptions.fromConfig(await ref.watch(apiClientProvider).get<Map<String, dynamic>>('config/public'), app);
}, retry: (_, _) => null);
