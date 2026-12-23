// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/foundation.dart';

/// 'ios' or 'android' (the platform name the backend stores with a device token).
String devicePlatformName() => defaultTargetPlatform == TargetPlatform.iOS ? 'ios' : 'android';

/// Firebase identifiers for push (FCM; iOS through APNs via Firebase). These are PUBLIC app identifiers, passed as
/// build defines (`config/<flavor>.json`) — not secrets. The server-side credential (service account) stays on the
/// backend only. Empty values = push switched off for that build (the app works without it).
class PushConfig {
  const PushConfig({
    required this.apiKey,
    required this.projectId,
    required this.messagingSenderId,
    required this.androidAppId,
    required this.iosAppId,
  });

  factory PushConfig.fromEnvironment() => const PushConfig(
    apiKey: String.fromEnvironment('FIREBASE_API_KEY'),
    projectId: String.fromEnvironment('FIREBASE_PROJECT_ID'),
    messagingSenderId: String.fromEnvironment('FIREBASE_MESSAGING_SENDER_ID'),
    androidAppId: String.fromEnvironment('FIREBASE_ANDROID_APP_ID'),
    iosAppId: String.fromEnvironment('FIREBASE_IOS_APP_ID'),
  );

  final String apiKey;
  final String projectId;
  final String messagingSenderId;
  final String androidAppId;
  final String iosAppId;

  /// The Firebase app id for [platform] ('android' / 'ios'), or null when push is not configured for it.
  String? appIdFor(String platform) {
    if (apiKey.isEmpty || projectId.isEmpty || messagingSenderId.isEmpty) return null;
    final id = platform == 'ios' ? iosAppId : androidAppId;
    return id.isEmpty ? null : id;
  }
}
