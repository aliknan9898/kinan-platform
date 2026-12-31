// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:material_ui/material_ui.dart' show BuildContext;

import 'data/device_photo_source.dart';
import 'data/photo_encoder.dart';
import 'data/warehouse_repository_impl.dart';
import 'domain/photo_source.dart';
import 'domain/warehouse_models.dart';
import 'presentation/scanner_screen.dart';

final warehouseRepositoryProvider = Provider<WarehouseRepository>(
  (ref) => WarehouseRepositoryImpl(api: KinanApiClient(ref.watch(apiClientProvider)), dio: ref.watch(dioProvider)),
);

/// The camera, the gallery and the barcode scanner. Overridden in tests.
final photoSourceProvider = Provider<PhotoSource>((ref) => DevicePhotoSource(ref.watch(preferencesStoreProvider)));
final photoEncoderProvider = Provider<Future<String> Function(List<int> bytes)>((ref) => encodePhoto);
final scanBarcodeProvider = Provider<Future<String?> Function(BuildContext context)>((ref) => scanBarcode);

final couriersProvider = FutureProvider.autoDispose<Couriers>((ref) async {
  try {
    return await ref.watch(warehouseRepositoryProvider).couriers();
  } catch (_) {
    return const Couriers(); // shipping by hand still works
  }
});

/// Kinan's warehouses; empty while they cannot be read (receiving works without them).
final addressesProvider = FutureProvider.autoDispose<List<WarehouseAddress>>((ref) async {
  try {
    return await ref.watch(warehouseRepositoryProvider).addresses();
  } catch (_) {
    return const [];
  }
});

/// The warehouse this phone works in, remembered like the website does (`kinan_wh`). Not personal data.
final chosenWarehouseProvider = NotifierProvider<ChosenWarehouse, String>(ChosenWarehouse.new);

class ChosenWarehouse extends Notifier<String> {
  static const _key = 'kinan_wh';
  bool _chosen = false;

  @override
  String build() {
    ref.read(preferencesStoreProvider).readAll({_key}).then((v) {
      if (ref.mounted && !_chosen) state = v[_key] ?? '';
    }, onError: (Object _) {});
    return '';
  }

  void choose(String key) {
    _chosen = true;
    state = key;
    ref.read(preferencesStoreProvider).write(_key, key.isEmpty ? null : key).ignore();
  }
}

/// The overview on screen. A failed refresh keeps the last data and says so, like the website.
class OverviewState {
  const OverviewState({this.data, this.updatedAt, this.loading = false, this.failure});
  final WarehouseOverview? data;
  final DateTime? updatedAt;
  final bool loading;
  final Object? failure;
}

final overviewProvider = NotifierProvider.autoDispose<OverviewController, OverviewState>(OverviewController.new);

class OverviewController extends Notifier<OverviewState> {
  int _request = 0;

  @override
  OverviewState build() {
    Future.microtask(load);
    return const OverviewState(loading: true);
  }

  Future<void> load() async {
    if (!ref.mounted) return;
    final request = ++_request;
    final repo = ref.read(warehouseRepositoryProvider);
    state = OverviewState(data: state.data, updatedAt: state.updatedAt, loading: true);
    try {
      final data = await repo.overview();
      if (!ref.mounted || request != _request) return; // a newer refresh answers
      state = OverviewState(data: data, updatedAt: DateTime.now());
    } catch (e) {
      if (!ref.mounted || request != _request) return;
      state = OverviewState(data: state.data, updatedAt: state.updatedAt, failure: e);
    }
  }
}
