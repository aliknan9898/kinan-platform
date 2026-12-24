// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_device/browser_sign_in.dart' show pkceStoreProvider;

import '../../core/di/providers.dart';
import '../../core/storage/local_data_eraser.dart';
import 'data/auth_remote_data_source.dart';
import 'data/auth_repository_impl.dart';
import 'data/social/apple_sign_in_service.dart';
import 'data/social/google_sign_in_service.dart';
import 'domain/auth_repository.dart';

export 'presentation/auth_controller.dart' show AuthController, authControllerProvider;
export 'presentation/sign_in_panel.dart' show SignInGate, SignInPanel;

/// Public providers of the auth feature (other features may import this file and auth/domain only).
final appleSignInServiceProvider = Provider<AppleSignInService>((ref) => const PluginAppleSignInService());
final googleSignInServiceProvider = Provider<GoogleSignInService>((ref) => PluginGoogleSignInService());

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => AuthRepositoryImpl(
    remote: AuthRemoteDataSource(ref.watch(apiClientProvider)),
    tokens: ref.watch(tokenStoreProvider),
    apple: ref.watch(appleSignInServiceProvider),
    google: ref.watch(googleSignInServiceProvider),
  ),
);

/// The Google SDK keeps its own signed-in account on the phone: forgotten on sign-out and account deletion.
List<LocalDataEraser> authLocalDataErasers(Ref ref) => [
  CallbackEraser('google_sdk', ref.read(googleSignInServiceProvider).signOut),
  CallbackEraser('browser_pkce', () => ref.read(pkceStoreProvider).clear()),
];
