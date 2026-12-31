// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/error/api_exception.dart';

import '../access/access_module.dart';
import 'data/quotes_repository_impl.dart';
import 'domain/shipment.dart';

final quotesRepositoryProvider = Provider<QuotesRepository>((ref) => QuotesRepositoryImpl(ref.watch(kinanApiClientProvider)));

/// Whether this phone may use Kinan Ship now, and with which countries. Read again when the account changes.
sealed class ShipAccess {
  const ShipAccess();
}

class ShipOpen extends ShipAccess {
  const ShipOpen(this.config);
  final ShipConfig config;
}

/// The server's 404: Kinan Ship is not open to this account (opening soon / staff preview off / not staff).
class ShipClosed extends ShipAccess {
  const ShipClosed();
}

/// KINAN's warehouses for this account. The form works without them, so a failure is not tried again on its own.
final shipWarehousesProvider = FutureProvider.autoDispose<List<ShipWarehouse>>((ref) async {
  final user = ref.watch(staffAccountProvider.select((a) => a.value?.user.id));
  return user == null ? const [] : ref.watch(quotesRepositoryProvider).warehouses();
}, retry: (_, _) => null);

final shipAccessProvider = FutureProvider<ShipAccess>((ref) async {
  ref.watch(staffAccountProvider.select((a) => a.value?.user.id));
  try {
    return ShipOpen(await ref.watch(quotesRepositoryProvider).config());
  } on ApiException catch (e) {
    if (e.kind == ApiErrorKind.notFound) return const ShipClosed();
    rethrow;
  }
});
