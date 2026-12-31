// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:material_ui/material_ui.dart';

import '../quotes/domain/shipment.dart';
import 'data/bookings_repository_impl.dart';
import 'data/secure_saved_bookings_store.dart';
import 'domain/booking.dart';
import 'presentation/booking_form_screen.dart';
import 'presentation/booking_status_screen.dart';
import 'presentation/my_bookings_screen.dart';

final bookingsRepositoryProvider = Provider<BookingsRepository>(
  (ref) => BookingsRepositoryImpl(api: ref.watch(kinanApiClientProvider), dio: ref.watch(dioProvider)),
);

/// Overridden in tests with an in-memory store.
final savedBookingsStoreProvider = Provider<SavedBookingsStore>((ref) => SecureSavedBookingsStore());

/// The bookings made on this phone, newest first.
final savedBookingsProvider = FutureProvider.autoDispose<List<SavedBooking>>((ref) => ref.watch(savedBookingsStoreProvider).all());

/// Opens the booking form for [offer] of [result]; [from] (null: our warehouse sends a stored parcel) / [to] carry the postcodes used for the prices.
Future<void> openBookingForm(
  BuildContext context, {
  required QuoteResult result,
  required Offer offer,
  required Place? from,
  required Place to,
}) => Navigator.of(context).push(
  MaterialPageRoute<void>(
    builder: (_) => BookingFormScreen(result: result, offer: offer, from: from, to: to),
  ),
);

Future<void> openMyBookings(BuildContext context) =>
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const MyBookingsScreen()));

Future<void> openBookingStatus(BuildContext context, SavedBooking saved, {Booking? first}) => Navigator.of(context).push(
  MaterialPageRoute<void>(
    builder: (_) => BookingStatusScreen(saved: saved, first: first),
  ),
);
