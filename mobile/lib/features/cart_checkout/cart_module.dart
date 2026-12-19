// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/di/providers.dart';
import '../../core/storage/local_data_eraser.dart';
import 'data/checkout_repository_impl.dart';
import 'data/delivery_estimate_repository_impl.dart';
import 'data/local_cart_store.dart';
import 'data/payment_repository_impl.dart';
import 'data/remote_cart_source.dart';
import 'data/stripe_payment_sheet_gateway.dart';
import 'domain/cart_merge_service.dart';
import 'domain/cart_repository.dart';
import 'domain/checkout.dart';
import 'domain/delivery_estimate.dart';
import 'domain/payment.dart';

/// Public providers of the cart feature.

export 'presentation/cart_controller.dart' show CartController, CartState, cartControllerProvider;
export 'presentation/checkout_screen.dart' show shippingCountries;

final localCartStoreProvider = Provider<LocalCartStore>((ref) => PrefsLocalCartStore());
final remoteCartSourceProvider = Provider<RemoteCartSource>((ref) => ApiRemoteCartSource(ref.watch(apiClientProvider)));
final cartMergeServiceProvider = Provider<CartMergeService>(
  (ref) => CartMergeService(local: ref.watch(localCartStoreProvider), remote: ref.watch(remoteCartSourceProvider)),
);
final deliveryEstimateRepositoryProvider = Provider<DeliveryEstimateRepository>(
  (ref) => DeliveryEstimateRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

final checkoutRepositoryProvider = Provider<CheckoutRepository>((ref) => CheckoutRepositoryImpl(ref.watch(kinanApiClientProvider)));

final paymentRepositoryProvider = Provider<PaymentRepository>((ref) => PaymentRepositoryImpl(ref.watch(kinanApiClientProvider)));
final paymentSheetGatewayProvider = Provider<PaymentSheetGateway>((ref) => StripePaymentSheetGateway());
final payOrderServiceProvider = Provider<PayOrderService>(
  (ref) => PayOrderService(repo: ref.watch(paymentRepositoryProvider), sheet: ref.watch(paymentSheetGatewayProvider)),
);

/// The cart's contribution to sign-out / account-deletion wiping.
List<LocalDataEraser> cartLocalDataErasers(Ref ref) => [CallbackEraser('cart', ref.read(localCartStoreProvider).clear)];
