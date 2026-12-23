// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_ship/features/bookings/data/secure_saved_bookings_store.dart';
import 'package:kinan_ship/features/bookings/domain/booking.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('remembers newest first, forgets one, clear() erases the key', () async {
    FlutterSecureStorage.setMockInitialValues({});
    final store = SecureSavedBookingsStore();
    await store.remember(const SavedBooking('A', 'ta'));
    await store.remember(const SavedBooking('B', 'tb'));
    await store.remember(const SavedBooking('A', 'ta2'));
    expect((await store.all()).map((b) => '${b.ref}:${b.token}'), ['A:ta2', 'B:tb']);
    await store.forget('B');
    expect((await store.all()).map((b) => b.ref), ['A']);
    await store.clear();
    expect(await store.all(), isEmpty);
    expect(await const FlutterSecureStorage().read(key: SecureSavedBookingsStore.key), isNull);
  });

  test('a damaged value reads as no bookings', () async {
    FlutterSecureStorage.setMockInitialValues({SecureSavedBookingsStore.key: 'not json'});
    expect(await SecureSavedBookingsStore().all(), isEmpty);
  });
}
