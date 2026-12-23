// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/features/auth/data/social/apple_sign_in_service.dart';

void main() {
  final messenger = TestWidgetsFlutterBinding.ensureInitialized().defaultBinaryMessenger;
  const channel = MethodChannel('com.aboutyou.dart_packages.sign_in_with_apple');

  // The native plugin answers "available" on both platforms (SignInWithApplePlugin.kt always returns true).
  setUp(() => messenger.setMockMethodCallHandler(channel, (call) async => call.method == 'isAvailable' ? true : null));
  tearDown(() {
    messenger.setMockMethodCallHandler(channel, null);
    debugDefaultTargetPlatformOverride = null;
  });

  test('Sign in with Apple is offered on iOS', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    expect(await const PluginAppleSignInService().isAvailable(), isTrue);
  });

  test('Sign in with Apple is not offered on Android, although the plugin says it is available', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.android;
    expect(await const PluginAppleSignInService().isAvailable(), isFalse);
  });
}
