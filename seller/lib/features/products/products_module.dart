// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';

import 'data/seller_products_repository_impl.dart';
import 'domain/product_prices.dart';
import 'domain/seller_product.dart';

final sellerProductsRepositoryProvider = Provider<SellerProductsRepository>(
  (ref) => SellerProductsRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

final sellerProductsProvider = FutureProvider.autoDispose.family<ProductsPage, (ProductFilter, int)>(
  (ref, q) => ref.watch(sellerProductsRepositoryProvider).page(q.$1, q.$2),
);

/// The price editor of one product.
final productPricesProvider = FutureProvider.autoDispose.family<ProductPrices, String>(
  (ref, id) => ref.watch(sellerProductsRepositoryProvider).prices(id),
);
