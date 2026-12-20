// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';

import 'data/money_repository_impl.dart';
import 'domain/money.dart';

export 'domain/money.dart';

final moneyRepositoryProvider = Provider<MoneyRepository>((ref) => MoneyRepositoryImpl(ref.watch(apiClientProvider)));
final payoutsProvider = FutureProvider.autoDispose<List<Payout>>((ref) => ref.watch(moneyRepositoryProvider).payouts());
final ledgerProvider = FutureProvider.autoDispose<LedgerSummary>((ref) => ref.watch(moneyRepositoryProvider).ledger());
