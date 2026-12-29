// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'data/requests.dart';
import 'domain/requests.dart';
export 'presentation/requests.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/di/providers.dart';
import '../../core/session/session_controller.dart';
import '../auth/auth_module.dart';
import 'data/account_deletion_repository_impl.dart';
import 'data/account_profile_repository_impl.dart';
import 'domain/account_deletion_repository.dart';
import 'domain/account_deletion_service.dart';
import 'domain/account_profile.dart';

export 'presentation/address_sheet.dart' show showAddressSheet;

final accountDeletionRepositoryProvider = Provider<AccountDeletionRepository>(
  (ref) => AccountDeletionRepositoryImpl(ref.watch(apiClientProvider)),
);

final accountDeletionServiceProvider = Provider<AccountDeletionService>(
  (ref) => AccountDeletionService(
    repository: ref.watch(accountDeletionRepositoryProvider),
    reauthenticate: (proof, userId) =>
        ref.read(authRepositoryProvider).reauthenticate(proof, expectedUserId: userId, lang: ref.read(appLanguageProvider)),
    currentUser: () => ref.read(sessionProvider).user,
    erasers: ref.watch(localDataErasersProvider),
    onWiped: () => ref.read(sessionProvider.notifier).becameGuest(),
  ),
);

final accountProfileRepositoryProvider = Provider<AccountProfileRepository>(
  (ref) => AccountProfileRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

/// The signed-in customer's address book (server-side only; nothing is kept on the phone).
final addressBookProvider = FutureProvider.autoDispose<AddressBook>((ref) => ref.watch(accountProfileRepositoryProvider).addresses());

/// The signed-in customer's Kinan ID; read again when another customer signs in. Nothing is kept on the phone.
final kinanIdProvider = FutureProvider.autoDispose<String?>((ref) async {
  final userId = ref.watch(sessionProvider.select((s) => s.user?.id));
  return userId == null ? null : ref.watch(accountProfileRepositoryProvider).kinanId();
});

final requestsRepositoryProvider = Provider<RequestRepository>((ref) => RequestApi(ref.watch(kinanApiClientProvider)));
final requestsProvider = FutureProvider.autoDispose<List<ProductRequest>>((ref) => ref.watch(requestsRepositoryProvider).list());
