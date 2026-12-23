// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_ship/features/bookings/domain/booking.dart';

Booking _b(String status, {String? stage, List<TrackEvent> events = const []}) => Booking(
  ref: 'KS-1',
  status: status,
  statusLabel: '',
  carrier: 'DHL',
  service: 'Express',
  daysMin: 2,
  daysMax: 4,
  currency: 'EUR',
  shippingMinor: 1000,
  dutiesTaxesMinor: 0,
  priceMinor: 1000,
  fromCity: 'A',
  toCity: 'B',
  trackStage: stage,
  events: events,
);

void main() {
  final scan = [TrackEvent(at: DateTime.utc(2026, 12, 19), text: 'Picked up')];

  test('only what the server knows is reached', () {
    expect(_b('pending_payment').lifecycle, isEmpty, reason: 'not paid yet: no parcel lifecycle');
    expect(_b('cancelled').lifecycle, isEmpty);
    expect(_b('paid').lifecycle, [true, false, false, false, false, false]);
    expect(_b('booked').lifecycle, [true, true, false, false, false, false]);
    expect(_b('booked', stage: 'pre_transit', events: scan).lifecycle, [true, true, true, false, false, false]);
    expect(_b('booked', stage: 'in_transit', events: scan).lifecycle, [true, true, true, true, false, false]);
    expect(_b('delivered').lifecycle, everyElement(isTrue));
  });
}
