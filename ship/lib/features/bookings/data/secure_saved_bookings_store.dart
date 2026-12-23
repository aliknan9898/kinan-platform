// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../domain/booking.dart';

/// Booking references with their secret tokens, in the Keychain / Keystore (never SharedPreferences: the token opens
/// the booking, its addresses and its label). Newest first. Wiped on sign-out by the eraser in `bookings_module.dart`.
class SecureSavedBookingsStore implements SavedBookingsStore {
  SecureSavedBookingsStore([FlutterSecureStorage? storage])
    : _storage = storage ?? const FlutterSecureStorage(iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device));

  final FlutterSecureStorage _storage;
  static const key = 'kinan_ship_bookings';

  @override
  Future<List<SavedBooking>> all() async {
    try {
      final raw = await _storage.read(key: key);
      final list = raw == null ? const <dynamic>[] : jsonDecode(raw) as List<dynamic>;
      return [
        for (final e in list)
          if (e is Map && e['ref'] is String && e['t'] is String) SavedBooking(e['ref'] as String, e['t'] as String),
      ];
    } catch (_) {
      return const [];
    }
  }

  Future<void> _save(List<SavedBooking> list) => _storage.write(
    key: key,
    value: jsonEncode([
      for (final b in list.take(50)) {'ref': b.ref, 't': b.token},
    ]),
  );

  @override
  Future<void> remember(SavedBooking booking) async => _save([booking, ...(await all()).where((b) => b.ref != booking.ref)]);

  @override
  Future<void> forget(String ref) async => _save((await all()).where((b) => b.ref != ref).toList());

  @override
  Future<void> clear() => _storage.delete(key: key);
}
