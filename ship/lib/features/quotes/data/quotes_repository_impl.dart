// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/ship_paths.dart';
import '../../../core/ship_terms.dart';
import '../domain/shipment.dart';

class QuotesRepositoryImpl implements QuotesRepository {
  QuotesRepositoryImpl(this.api);
  final KinanApiClient api;

  @override
  Future<ShipConfig> config() => api.getObject(ShipPaths.config, decodeConfig);

  @override
  Future<List<ShipWarehouse>> warehouses() => api.getObject(
    ShipPaths.warehouses,
    (r) => [
      for (final w in r.objects('warehouses'))
        if (w.strOrNull('country') case final country?)
          ShipWarehouse(
            name: w.strOrNull('name') ?? '',
            country: country,
            city: w.strOrNull('city') ?? '',
            postalCode: w.strOrNull('postal_code') ?? '',
            recipient: w.strOrNull('recipient') ?? '',
            phone: w.strOrNull('phone') ?? '',
            line1: w.strOrNull('line1') ?? '',
            line2: w.strOrNull('line2') ?? '',
          ),
    ],
  );

  @override
  Future<QuoteResult> compare(ShipmentRequest shipment) async {
    try {
      return await api.postObject(ShipPaths.quotes, shipment.toJson(), decodeQuote);
    } on ApiException catch (e) {
      final details = e.details;
      if (e.kind == ApiErrorKind.validation && details is Map) {
        throw ShipmentRejected({
          for (final MapEntry(:key, :value) in details.entries)
            if (value is String) '$key': value,
        }, e.message ?? '');
      }
      rethrow;
    }
  }

  static ShipConfig decodeConfig(JsonReader r) {
    final countries = <ShipCountry>[
      for (final c in (r.json['countries'] as List<dynamic>? ?? const []))
        if (c is List && c.length >= 2 && c[0] is String)
          ShipCountry(c[0] as String, '${c[1]}', c.length > 2 && c[2] is String ? c[2] as String : ''),
    ];
    if (countries.isEmpty) throw const ApiException(ApiErrorKind.unknown, code: 'BAD_RESPONSE', message: 'Unexpected answer (countries)');
    return ShipConfig(
      demo: r.flag('demo'),
      currency: r.strOrNull('currency') ?? 'EUR',
      maxParcels: r.objOrNull('limits')?.intOrNull('parcels') ?? 10,
      countries: countries,
    );
  }

  static Offer decodeOffer(JsonReader o) => Offer(
    id: o.str('id'),
    carrier: o.str('carrier'),
    service: o.strOrNull('service') ?? '',
    shippingMinor: o.integer('shipping_minor'),
    dutiesTaxesMinor: o.intOrNull('duties_taxes_minor') ?? 0,
    priceMinor: o.integer('price_minor'),
    daysMin: o.integer('days_min'),
    daysMax: o.integer('days_max'),
    dutiesEstimated: o.flag('duties_estimated'),
    cheapest: o.flag('cheapest'),
    fastest: o.flag('fastest'),
    bestValue: o.flag('best_value'),
    terms: ShipTerms.decode(o.objOrNull('terms')),
    bookable: o.flag('bookable'),
    doorToDoor: o.flag('door_to_door'),
    dropoff: o.flag('dropoff'),
    customsForm: o.flag('customs_form'),
  );

  static QuoteResult decodeQuote(JsonReader r) => QuoteResult(
    currency: r.strOrNull('currency') ?? 'EUR',
    chargeableKg: r.numOrNull('chargeable_kg') ?? 0,
    customsExpected: r.flag('customs_expected'),
    options: [for (final o in r.objects('options')) decodeOffer(o)],
    quoteId: r.strOrNull('quote_id'),
    demo: r.flag('demo'),
  );
}
