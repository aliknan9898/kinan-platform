// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';

import 'data/inbox_repository_impl.dart';
import 'domain/inbox.dart';

export 'domain/inbox.dart';

final inboxRepositoryProvider = Provider<InboxRepository>((ref) => InboxRepositoryImpl(ref.watch(apiClientProvider)));
final notificationsProvider = FutureProvider.autoDispose<NotificationsPage>((ref) => ref.watch(inboxRepositoryProvider).notifications());
final exceptionsProvider = FutureProvider.autoDispose<List<OpsException>>((ref) => ref.watch(inboxRepositoryProvider).exceptions());
final tasksProvider = FutureProvider.autoDispose<List<AdminTask>>((ref) => ref.watch(inboxRepositoryProvider).tasks());
