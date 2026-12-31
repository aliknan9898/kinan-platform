// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';

import 'data/kinan_catalog_repository_impl.dart';
import 'domain/kinan_catalog.dart';
export 'presentation/catalog_add_screen.dart' show CatalogAddScreen;
export 'presentation/kinan_catalog_screen.dart' show KinanCatalogScreen;

final kinanCatalogRepositoryProvider = Provider<KinanCatalogRepository>(
  (ref) => KinanCatalogRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

final kinanCatalogProvider = FutureProvider.autoDispose.family<CatalogPage, CatalogQuery>(
  (ref, q) => ref.watch(kinanCatalogRepositoryProvider).browse(q),
);

final catalogDetailsProvider = FutureProvider.autoDispose.family<CatalogDetails, String>(
  (ref, id) => ref.watch(kinanCatalogRepositoryProvider).details(id),
);
