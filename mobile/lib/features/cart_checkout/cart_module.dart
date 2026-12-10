// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/di/providers.dart';
import '../../core/storage/local_data_eraser.dart';
import 'data/local_cart_store.dart';
import 'data/remote_cart_source.dart';
import 'data/shipping_quote_repository_impl.dart';
import 'domain/cart_merge_service.dart';
import 'domain/cart_repository.dart';
import 'domain/shipping_quote.dart';

/// Public providers of the cart feature.
final localCartStoreProvider = Provider<LocalCartStore>((ref) => PrefsLocalCartStore());
final remoteCartSourceProvider = Provider<RemoteCartSource>((ref) => ApiRemoteCartSource(ref.watch(apiClientProvider)));
final cartMergeServiceProvider = Provider<CartMergeService>(
  (ref) => CartMergeService(local: ref.watch(localCartStoreProvider), remote: ref.watch(remoteCartSourceProvider)),
);
final shippingQuoteRepositoryProvider = Provider<ShippingQuoteRepository>(
  (ref) => ShippingQuoteRepositoryImpl(ref.watch(apiClientProvider)),
);

/// The cart's contribution to sign-out / account-deletion wiping.
List<LocalDataEraser> cartLocalDataErasers(Ref ref) => [CallbackEraser('cart', ref.read(localCartStoreProvider).clear)];
