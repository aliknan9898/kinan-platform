// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../di/providers.dart';
import 'auth_state.dart';
import 'profile_cache.dart';

final profileCacheProvider = Provider<ProfileCache>((ref) => throw StateError('Override profileCacheProvider'));

/// The single source of truth for [AuthState]. Features read it (`ref.watch(sessionProvider)`); only the auth and
/// account features change it, through the methods below. Starts as guest: nothing waits for a network call.
final sessionProvider = NotifierProvider<SessionController, AuthState>(SessionController.new);

class SessionController extends Notifier<AuthState> {
  @override
  AuthState build() {
    final sub = ref.watch(sessionEventsProvider).expired.listen((_) => unawaited(expire()));
    ref.onDispose(sub.cancel);
    return const GuestState();
  }

  /// A sign-in (or restore) succeeded. Tokens are already in the [TokenStore].
  Future<void> signedIn(SessionUser user) async {
    await ref.read(profileCacheProvider).write(user);
    state = AuthenticatedState(user);
  }

  /// The server ended the session (401 without a valid refresh). The token store is already cleared by the
  /// AuthInterceptor; the cached profile goes too. Browsing continues as guest.
  Future<void> expire() async {
    final previous = state.user;
    if (state is! AuthenticatedState) return;
    state = ExpiredState(previous);
    await ref.read(profileCacheProvider).clear();
  }

  /// Sign-out or account deletion finished wiping local data: back to the guest home state.
  void becameGuest() => state = const GuestState();
}
