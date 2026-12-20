// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';

import 'data/overview_repository_impl.dart';
import 'domain/overview.dart';

export 'domain/overview.dart';

final overviewRepositoryProvider = Provider<OverviewRepository>((ref) => OverviewRepositoryImpl(ref.watch(apiClientProvider)));
final overviewProvider = FutureProvider.autoDispose<Overview>((ref) => ref.watch(overviewRepositoryProvider).load());
