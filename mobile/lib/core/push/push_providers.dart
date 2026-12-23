// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../preferences/app_preferences.dart';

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
final pushChoiceProvider = NotifierProvider<PushChoice, bool>(PushChoice.new);

class PushChoice extends Notifier<bool> {
  bool busy = false;
  @override
  bool build() => ref.read(savedPreferencesProvider).push != 'off';
  Future<void> change(bool on) async {
    final service = ref.read(pushNotificationServiceProvider);
    if (service == null || busy) return;
    busy = true;
    try {
      if (on) {
        if (!await service.enable()) return;
      } else {
        await service.unregister();
        await service.clearLocal();
      }
      state = on;
      await ref.read(preferencesStoreProvider).write('kinan_push', on ? 'on' : 'off');
    } finally {
      busy = false;
    }
  }
}
