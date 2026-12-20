// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';

import 'data/staff_repository_impl.dart';
import 'domain/staff.dart';

export 'domain/staff.dart';

final staffRepositoryProvider = Provider<StaffRepository>((ref) => StaffRepositoryImpl(ref.watch(apiClientProvider)));
final teamProvider = FutureProvider.autoDispose<List<Employee>>((ref) => ref.watch(staffRepositoryProvider).team());
final sectionsProvider = FutureProvider.autoDispose<List<SectionInfo>>((ref) => ref.watch(staffRepositoryProvider).sections());
final activityProvider = FutureProvider.autoDispose.family<List<ActivityEntry>, String>(
  (ref, id) => ref.watch(staffRepositoryProvider).activity(id),
);
