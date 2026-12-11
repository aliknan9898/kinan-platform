// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/di/providers.dart';
import '../../core/money/money.dart';
import 'data/catalog_repository_impl.dart';
import 'domain/product.dart';

/// Public providers of the catalogue feature.
final catalogRepositoryProvider = Provider<CatalogRepository>((ref) => CatalogRepositoryImpl(ref.watch(kinanApiClientProvider)));

/// Display rates, fetched once per app session (refresh with `ref.invalidate`).
final fxRatesProvider = FutureProvider<FxRates>((ref) => ref.watch(catalogRepositoryProvider).fxRates());
