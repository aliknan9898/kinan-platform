// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// One piece of personal data kept on the phone (tokens, profile, cart, push token, provider sign-in…).
/// Features register theirs in [localDataErasersProvider](../di/providers.dart); account deletion runs them all.
abstract interface class LocalDataEraser {
  /// Short, non-personal name for logs and test assertions, e.g. `tokens`.
  String get name;
  Future<void> erase();
}

/// Wraps a callback as a [LocalDataEraser].
class CallbackEraser implements LocalDataEraser {
  const CallbackEraser(this.name, this._erase);
  @override
  final String name;
  final Future<void> Function() _erase;
  @override
  Future<void> erase() => _erase();
}
