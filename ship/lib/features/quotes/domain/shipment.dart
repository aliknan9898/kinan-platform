// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/l10n/european_text.dart';

import '../../../core/ship_terms.dart';

/// `GET /api/ship/config`: the countries Kinan Ship serves and the limits (src/ship/quotes.js `publicConfig`).
class ShipConfig {
  const ShipConfig({required this.demo, required this.currency, required this.maxParcels, required this.countries});
  final bool demo;
  final String currency;
  final int maxParcels;
  final List<ShipCountry> countries;
}

class ShipCountry {
  const ShipCountry(this.code, this.en, this.ar);
  final String code;
  final String en;
  final String ar;
  String name(String language) => language == 'ar' && ar.isNotEmpty ? ar : europeanCountryName(code, language) ?? en;
}

/// A KINAN warehouse this account may send to or from (`GET /api/ship/warehouses`), with the address to write on the parcel.
class ShipWarehouse {
  const ShipWarehouse({
    required this.name,
    required this.country,
    this.city = '',
    this.postalCode = '',
    this.recipient = '',
    this.phone = '',
    this.line1 = '',
    this.line2 = '',
  });
  final String name;
  final String country;
  final String city;
  final String postalCode;
  final String recipient;
  final String phone;
  final String line1;
  final String line2;
}

/// One end of the shipment: country, town, optional postcode (the form's `from.*` / `to.*`).
class Place {
  const Place({required this.country, this.city = '', this.postalCode = '', this.warehouse});
  final String country;
  final String city;
  final String postalCode;

  /// The warehouse the customer chose for this end; fills the address when booking.
  final ShipWarehouse? warehouse;
  Map<String, dynamic> toJson() => {'country': country, 'city': city, 'postal_code': postalCode};
}

/// The numbers as typed: the server validates them and answers with per-field messages.
class ParcelInput {
  const ParcelInput({this.weightKg = '', this.lengthCm = '', this.widthCm = '', this.heightCm = ''});
  final String weightKg;
  final String lengthCm;
  final String widthCm;
  final String heightCm;
  Map<String, dynamic> toJson() => {'weight_kg': weightKg, 'length_cm': lengthCm, 'width_cm': widthCm, 'height_cm': heightCm};
}

class Goods {
  const Goods({this.description = '', this.value = '', this.items = '1'});
  final String description;
  final String value;
  final String items;
  Map<String, dynamic> toJson() => {'description': description, 'value': value, 'items': items};
}

class ShipmentRequest {
  const ShipmentRequest({required Place this.from, required this.to, required this.parcels, required this.goods}) : storedParcel = null;

  /// A parcel kept in our warehouse: the server takes its origin, weight and size from the warehouse's record.
  const ShipmentRequest.stored({required String this.storedParcel, required this.to, required this.goods})
    : from = null,
      parcels = const [];
  final Place? from;
  final String? storedParcel;
  final Place to;
  final List<ParcelInput> parcels;
  final Goods goods;
  Map<String, dynamic> toJson() => {
    if (storedParcel != null)
      'stored_parcel': storedParcel
    else ...{
      'from': from?.toJson(),
      'parcels': [for (final p in parcels) p.toJson()],
    },
    'to': to.toJson(),
    'goods': goods.toJson(),
    // This app explains every kind of terms, so the server may send offers that are not DDP
    'shows_terms': true,
  };
}

/// One carrier offer with its own shipping terms. Money in whole cents of [QuoteResult.currency].
class Offer {
  const Offer({
    required this.id,
    required this.carrier,
    required this.service,
    required this.shippingMinor,
    required this.dutiesTaxesMinor,
    required this.priceMinor,
    required this.daysMin,
    required this.daysMax,
    this.dutiesEstimated = false,
    this.cheapest = false,
    this.fastest = false,
    this.bestValue = false,
    this.terms = const ShipTerms(),
    this.bookable = false,
    this.doorToDoor = false,
    this.dropoff = false,
    this.customsForm = false,
  });
  final String id;
  final String carrier;
  final String service;
  final int shippingMinor;
  final int dutiesTaxesMinor;
  final int priceMinor;
  final int daysMin;
  final int daysMax;
  final bool dutiesEstimated;
  final bool cheapest;
  final bool fastest;
  final bool bestValue;
  final ShipTerms terms;

  /// The carrier confirmed the terms. Offers that are not bookable are shown last and cannot be chosen.
  final bool bookable;
  final bool doorToDoor;
  final bool dropoff;

  /// Needs the customs form, which only the website has.
  final bool customsForm;
  bool get canChoose => bookable && !customsForm;
}

enum OfferSort { price, speed }

class QuoteResult {
  const QuoteResult({
    required this.currency,
    required this.chargeableKg,
    required this.customsExpected,
    required this.options,
    this.quoteId,
    this.demo = false,
  });
  final String currency;
  final num chargeableKg;
  final bool customsExpected;
  final List<Offer> options;

  /// Needed to book; absent when there is no offer.
  final String? quoteId;
  final bool demo;

  /// The website's two orders: price then speed, or speed then price (public/assets/ship.js `draw`).
  List<Offer> sorted(OfferSort sort) => [...options]
    ..sort((a, b) {
      if (a.bookable != b.bookable) return a.bookable ? -1 : 1;
      if (sort == OfferSort.price) return a.priceMinor != b.priceMinor ? a.priceMinor - b.priceMinor : a.daysMax - b.daysMax;
      if (a.daysMax != b.daysMax) return a.daysMax - b.daysMax;
      return a.daysMin != b.daysMin ? a.daysMin - b.daysMin : a.priceMinor - b.priceMinor;
    });
}

/// The server's answer to a shipment it cannot price: per-field messages keyed like the website's inputs
/// (`from.city`, `parcels.0.weight_kg`, `goods.value`…) and a general one under `parcels`.
class ShipmentRejected implements Exception {
  const ShipmentRejected(this.fields, this.message);
  final Map<String, String> fields;
  final String message;
}

abstract interface class QuotesRepository {
  Future<ShipConfig> config();

  /// Empty for a guest.
  Future<List<ShipWarehouse>> warehouses();
  Future<QuoteResult> compare(ShipmentRequest shipment);
}
