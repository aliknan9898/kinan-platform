// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'local_data_eraser.dart';

/// Runs every [LocalDataEraser]. Each step is attempted even when an earlier one fails (a broken Keychain entry
/// must not leave the cart or push token behind). Returns the names of the steps that failed.
Future<List<String>> wipeLocalData(Iterable<LocalDataEraser> erasers) async {
  final failed = <String>[];
  for (final e in erasers) {
    try {
      await e.erase();
    } catch (_) {
      failed.add(e.name);
    }
  }
  return failed;
}
