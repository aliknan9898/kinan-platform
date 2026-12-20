// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';

import 'data/care_repository_impl.dart';
import 'domain/care.dart';

export 'domain/care.dart';

final careRepositoryProvider = Provider<CareRepository>((ref) => CareRepositoryImpl(ref.watch(apiClientProvider)));
final returnsProvider = FutureProvider.autoDispose<List<ReturnCase>>((ref) => ref.watch(careRepositoryProvider).returns());
final requestsProvider = FutureProvider.autoDispose<List<ItemRequest>>((ref) => ref.watch(careRepositoryProvider).requests());
