// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// This device's push registration. Phase 2 ships the interface; the FCM / APNs implementation follows once the backend
/// accepts native device tokens (today `POST /api/push/devices` stores Expo tokens — see docs/API_CONTRACT.md).
abstract interface class PushTokenRegistry {
  /// Tell the backend to stop sending to this device (best effort; used on sign-out).
  Future<void> unregister();

  /// Forget the device token and any notification state kept on the phone (account deletion, sign-out).
  Future<void> clearLocal();
}

class NoopPushTokenRegistry implements PushTokenRegistry {
  const NoopPushTokenRegistry();
  @override
  Future<void> unregister() async {}
  @override
  Future<void> clearLocal() async {}
}
