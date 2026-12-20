// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';

import 'data/approvals_repository_impl.dart';
import 'domain/approvals.dart';

export 'domain/approvals.dart';

final approvalsRepositoryProvider = Provider<ApprovalsRepository>((ref) => ApprovalsRepositoryImpl(ref.watch(apiClientProvider)));
final pendingListingsProvider = FutureProvider.autoDispose<ListingsPage>((ref) => ref.watch(approvalsRepositoryProvider).pending());
