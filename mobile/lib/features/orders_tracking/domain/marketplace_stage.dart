// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// The six marketplace tracking stages every customer sees (design tokens `tracking.marketplace6Stages`). Never
/// renamed or re-ordered; a delay or problem is shown next to the current stage, not as a stage of its own.
enum MarketplaceStage { paid, purchasing, atWarehouse, shipped, outForDelivery, delivered }

/// One stage as shown on the timeline: reached or not, and when (null when the backend has no time for it).
typedef StageState = ({MarketplaceStage stage, bool reached, DateTime? at});

const _rank = <String, int>{
  'paid': 0,
  'procuring': 1,
  'awaiting_parcels': 2,
  'ready_to_ship': 2,
  'shipped': 3,
  'out_for_delivery': 4,
  'delivered': 5,
};

const _keys = <MarketplaceStage, List<String>>{
  MarketplaceStage.paid: ['paid'],
  MarketplaceStage.purchasing: ['procuring', 'procure_started'],
  MarketplaceStage.atWarehouse: ['awaiting_parcels', 'ready_to_ship', 'at_warehouse'],
  MarketplaceStage.shipped: ['shipped'],
  MarketplaceStage.outForDelivery: ['out_for_delivery'],
  MarketplaceStage.delivered: ['delivered'],
};

/// Maps an order's backend status and timeline onto the six stages. A stage counts as reached when the status is at
/// or past it, or when the timeline already holds its time (carrier events can arrive before the status moves).
/// Unpaid, cancelled and refunded orders reach nothing.
List<StageState> marketplaceStages(String status, Map<String, DateTime?> timeline) {
  DateTime? at(MarketplaceStage s) {
    for (final k in _keys[s]!) {
      final d = timeline[k] ?? timeline['status:$k'];
      if (d != null) return d;
    }
    return null;
  }

  var current = _rank[status] ?? -1;
  for (final s in MarketplaceStage.values) {
    if (at(s) != null && s.index > current && current >= 0) current = s.index;
  }
  return [for (final s in MarketplaceStage.values) (stage: s, reached: current >= s.index, at: at(s))];
}
