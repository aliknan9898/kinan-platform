// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/ship_terms.dart';

/// Sender or receiver, as the booking form sends them (src/ship/bookings.js validates every field).
class Person {
  const Person({this.name = '', this.phone = '', this.email = '', this.line1 = '', this.line2 = '', this.postalCode = ''});
  final String name;
  final String phone;
  final String email;
  final String line1;
  final String line2;
  final String postalCode;
  Map<String, dynamic> toJson() => {
    'name': name,
    'phone': phone,
    'email': email,
    'line1': line1,
    'line2': line2,
    'postal_code': postalCode,
  };
}

class BookingRequest {
  const BookingRequest({
    required this.quoteId,
    required this.optionId,
    this.sender,
    required this.receiver,
    required this.acceptTerms,
    required this.noProhibited,
    required this.language,
    this.incoterm,
    this.acceptDuties = false,
    this.acceptExw = false,
  });
  final String quoteId;
  final String optionId;

  /// Null for a parcel from our storage: the sender is our warehouse.
  final Person? sender;
  final Person receiver;
  final bool acceptTerms;
  final bool noProhibited;
  final String language;

  /// The terms the customer read; the server refuses the booking when they are not the ones of the quote.
  final String? incoterm;
  final bool acceptDuties;
  final bool acceptExw;
  Map<String, dynamic> toJson() => {
    'lang': language,
    'quote_id': quoteId,
    'option_id': optionId,
    'sender': ?sender?.toJson(),
    'receiver': receiver.toJson(),
    'accept_terms': acceptTerms,
    'no_prohibited': noProhibited,
    'incoterm': incoterm,
    'accept_duties': acceptDuties,
    'accept_exw': acceptExw,
  };
}

class TrackEvent {
  const TrackEvent({required this.at, required this.text, this.place});
  final DateTime at;
  final String text;
  final String? place;
}

/// `customerView` in src/ship/bookings.js.
class Booking {
  const Booking({
    required this.ref,
    required this.status,
    required this.statusLabel,
    required this.carrier,
    required this.service,
    required this.daysMin,
    required this.daysMax,
    required this.currency,
    required this.shippingMinor,
    required this.dutiesTaxesMinor,
    required this.priceMinor,
    required this.fromCity,
    required this.toCity,
    this.demo = false,
    this.payUrl,
    this.demoPayment = false,
    this.trackingCarrier,
    this.trackingNumbers = const [],
    this.trackingUrl,
    this.labelAvailable = false,
    this.invoiceAvailable = false,
    this.pickupConfirmation,
    this.events = const [],
    this.trackStage,
    this.terms = const ShipTerms(),
    this.cancelRequested = false,
  });
  final String ref;
  final String status;
  final String statusLabel;
  final String carrier;
  final String service;
  final int daysMin;
  final int daysMax;
  final String currency;
  final int shippingMinor;
  final int dutiesTaxesMinor;
  final int priceMinor;
  final String fromCity;
  final String toCity;
  final bool demo;
  final String? payUrl;
  final bool demoPayment;
  final String? trackingCarrier;
  final List<String> trackingNumbers;
  final String? trackingUrl;
  final bool labelAvailable;
  final bool invoiceAvailable;
  final String? pickupConfirmation;
  final List<TrackEvent> events;

  /// The carrier's tracking stage (`track.stage`: `pre_transit`, `in_transit`, `delivered`, `problem`, `unknown`).
  final String? trackStage;
  final ShipTerms terms;

  /// The customer asked to cancel a paid booking; our team refunds it.
  final bool cancelRequested;

  /// Before the carrier is booked, as on the website. The server decides.
  bool get canCancel =>
      !cancelRequested && trackingNumbers.isEmpty && trackingUrl == null && const {'pending_payment', 'paid', 'attention'}.contains(status);

  /// The carrier has the parcel: delivered, a carrier stage on the way, or a first scan on a booked parcel.
  bool get handedToCarrier =>
      settled &&
      (status == 'delivered' || trackStage == 'delivered' || trackStage == 'in_transit' || (status == 'booked' && events.isNotEmpty));

  static const steps = ['pending_payment', 'paid', 'booked', 'delivered'];

  /// Index of the website's progress step (Payment → Paid → Carrier booked → Delivered), or -1 (cancelled, refunded…).
  int get step => steps.indexOf(status);
  bool get settled => status == 'paid' || status == 'booked' || status == 'delivered';
}

/// A booking this phone made: its reference and the secret token that opens it (the website keeps the same pair in
/// localStorage; here it lives in the secure store and is erased on sign-out).
class SavedBooking {
  const SavedBooking(this.ref, this.token);
  final String ref;
  final String token;
}

/// A downloaded document: a PDF, or the carrier's own page for it.
sealed class ShipDocument {
  const ShipDocument();
}

class PdfDocument extends ShipDocument {
  const PdfDocument(this.bytes, this.fileName);
  final List<int> bytes;
  final String fileName;
}

class LinkDocument extends ShipDocument {
  const LinkDocument(this.url);
  final Uri url;
}

class BookingRejected implements Exception {
  const BookingRejected(this.fields, this.message);
  final Map<String, String> fields;
  final String message;
}

abstract interface class BookingsRepository {
  /// Returns the booking and its token.
  Future<(Booking, String)> create(BookingRequest request);
  Future<Booking> view(String ref, String token);
  Future<Booking> demoPay(String ref, String token);
  Future<Booking> cancel(String ref, String token);
  Future<ShipDocument> label(String ref, String token);
  Future<ShipDocument> invoice(String ref, String token, String language);
}

abstract interface class SavedBookingsStore {
  Future<List<SavedBooking>> all();
  Future<void> remember(SavedBooking booking);
  Future<void> forget(String ref);
  Future<void> clear();
}
