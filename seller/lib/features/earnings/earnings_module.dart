// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';

import 'data/seller_earnings_repository_impl.dart';
import 'domain/seller_earnings.dart';
export 'data/seller_earnings_repository_impl.dart' show SellerEarningsRepositoryImpl;

final sellerEarningsRepositoryProvider = Provider<SellerEarningsRepository>(
  (ref) => SellerEarningsRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

final sellerEarningsProvider = FutureProvider.autoDispose<SellerEarnings>((ref) => ref.watch(sellerEarningsRepositoryProvider).earnings());
