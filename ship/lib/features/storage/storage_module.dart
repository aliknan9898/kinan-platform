// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:material_ui/material_ui.dart';

import '../access/access_module.dart';
import '../quotes/domain/shipment.dart';
import 'data/storage_repository_impl.dart';
import 'domain/storage.dart';
import 'presentation/storage_screen.dart';

final storageRepositoryProvider = Provider<StorageRepository>(
  (ref) => StorageRepositoryImpl(api: ref.watch(kinanApiClientProvider), dio: ref.watch(dioProvider)),
);

/// The signed-in customer's parcels and the services on them. Kept in memory only, and read again for another account.
final storageProvider = FutureProvider.autoDispose<StorageView>((ref) {
  ref.watch(staffAccountProvider.select((a) => a.value?.user.id));
  return ref.watch(storageRepositoryProvider).storage();
});

final collectProvider = FutureProvider.autoDispose<CollectView>((ref) {
  ref.watch(staffAccountProvider.select((a) => a.value?.user.id));
  return ref.watch(storageRepositoryProvider).collect();
});

/// One inspection photo: service, number, revision.
final inspectionPhotoProvider = FutureProvider.autoDispose.family<Uint8List, (String, int, int)>(
  (ref, k) async => Uint8List.fromList(await ref.watch(storageRepositoryProvider).photo(k.$1, k.$2, k.$3)),
);

/// Opens the customer's storage; answers the parcel they chose to send, if any.
Future<StoredParcel?> openStorage(BuildContext context, {required List<ShipCountry> countries}) =>
    Navigator.of(context).push(MaterialPageRoute<StoredParcel>(builder: (_) => StorageScreen(countries: countries)));
