// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../deep_link/deep_link_providers.dart';
import '../di/providers.dart';
import 'push_config.dart';
import 'push_messaging.dart';
import 'push_notification_service.dart';

/// Set in main() once Firebase is initialised (null: push not configured for this build → no push, app unaffected).
final pushMessagingProvider = Provider<PushMessaging?>((ref) => null);

final devicePlatformProvider = Provider<String>((ref) => devicePlatformName());

final pushNotificationServiceProvider = Provider<PushNotificationService?>((ref) {
  final messaging = ref.watch(pushMessagingProvider);
  if (messaging == null) return null;
  final s = PushNotificationService(
    messaging: messaging,
    api: ref.watch(apiClientProvider),
    navigator: ref.watch(deepLinkNavigatorProvider),
    platform: ref.watch(devicePlatformProvider),
  );
  ref.onDispose(s.dispose);
  return s;
});
