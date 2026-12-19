// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/network/kinan_api_client.dart';
import '../../cart_checkout/domain/delivery_estimate.dart';
import '../domain/order_tracking.dart';

class OrderTrackingRepositoryImpl implements OrderTrackingRepository {
  OrderTrackingRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<OrderTracking> tracking(String orderId) => _api.getObject(KinanPaths.orderTracking(orderId), decode);

  static OrderTracking decode(JsonReader r) {
    final w = r.objOrNull('delivery_window');
    final min = w?.intOrNull('min_days');
    final max = w?.intOrNull('max_days');
    final g = r.objOrNull('consolidation');
    return OrderTracking(
      orderId: r.str('order_id'),
      status: r.str('status'),
      statusLabel: r.strOrNull('status_label'),
      window: min != null && max != null && min > 0 && max >= min
          ? DeliveryWindow(min, max, w!.strOrNull('unit') == 'business_days' ? DayUnit.businessDays : DayUnit.calendarDays)
          : null,
      consolidation: g == null || !RegExp(r'^GRP-[0-9A-Z]{4,12}$').hasMatch(g.strOrNull('group_code') ?? '')
          ? null
          : ConsolidationProgress(
              groupCode: g.str('group_code'),
              status: _status(g.strOrNull('status')),
              parcelsArrived: g.intOrNull('parcels_arrived') ?? 0,
              parcelsExpected: g.intOrNull('parcels_expected') ?? 0,
            ),
      shipments: [
        for (final s in r.objects('shipments'))
          if (s.strOrNull('tracking_number') != null)
            Shipment(
              source: switch (s.strOrNull('source')) {
                'consolidated' => ShipmentSource.consolidated,
                'direct' => ShipmentSource.direct,
                _ => ShipmentSource.warehouse,
              },
              carrier: switch (s.strOrNull('carrier')) {
                'EUB' => Carrier.eub,
                'SFC' => Carrier.sfc,
                '4PX' => Carrier.fourPx,
                _ => null,
              },
              carrierName: s.strOrNull('carrier_name'),
              trackingNumber: s.str('tracking_number'),
              url: _httpsOrNull(s.strOrNull('url')),
              stage: s.intOrNull('stage'),
              events: [
                for (final e in s.objects('events'))
                  if (e.strOrNull('text') != null) TrackingEvent(text: e.str('text'), at: e.timeOrNull('at'), place: e.strOrNull('place')),
              ],
            ),
      ],
    );
  }

  static ConsolidationStatus _status(String? s) => switch (s) {
    'COLLECTING' => ConsolidationStatus.collecting,
    'WAITING_PARCELS' => ConsolidationStatus.waitingParcels,
    'READY_FOR_REPACK' => ConsolidationStatus.readyForRepack,
    'DISPATCHED' => ConsolidationStatus.dispatched,
    'EXCEPTION_HOLD' => ConsolidationStatus.onHold,
    _ => ConsolidationStatus.unknown,
  };

  /// Carrier pages open outside the app; only https links are kept.
  static String? _httpsOrNull(String? u) => u != null && Uri.tryParse(u)?.scheme == 'https' ? u : null;
}

class GuestTrackingImpl implements GuestTrackingRepository {
  GuestTrackingImpl(this.api);
  final KinanApiClient api;
  @override
  Future<PublicJourney> lookup(String reference, String email) =>
      api.postObject(KinanPaths.track, {'ref': reference, 'email': email}, decode);
  static PublicJourney decode(JsonReader r) => (
    reference: r.str('ref'),
    status: r.str('status'),
    next: r.strOrNull('next') ?? '',
    lines: [for (final l in r.objects('lines')) "${l.str('title')} × ${l.intOrNull('qty') ?? 1}"],
    history: [for (final h in r.objects('timeline').reversed) (text: h.str('event'), at: h.timeOrNull('at'))],
    parcels: [
      for (final p in r.objects('parcels'))
        (
          label: p.str('label'),
          number: p.strOrNull('number') ?? '',
          carrier: p.strOrNull('carrier') ?? '',
          events: [
            for (final e in p.objOrNull('track')?.objects('events') ?? const <JsonReader>[])
              (text: e.str('text'), place: e.strOrNull('place') ?? '', at: e.timeOrNull('at')),
          ],
        ),
    ],
  );
}
