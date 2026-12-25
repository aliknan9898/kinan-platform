// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// The four steps every customer sees (owner decision, 25 December 2026; design tokens `tracking.marketplaceStages`),
/// the same as on the website; a delay or problem is shown next to the current step, not as a step of its own.
enum MarketplaceStage { confirmed, preparing, onTheWay, delivered }

/// One stage as shown on the timeline: reached or not, and when (null when the backend has no time for it).
typedef StageState = ({MarketplaceStage stage, bool reached, DateTime? at});

const _rank = <String, int>{
  'paid': 0,
  'procuring': 1,
  'awaiting_parcels': 1,
  'ready_to_ship': 1,
  'shipped': 2,
  'out_for_delivery': 2,
  'delivered': 3,
};

const _keys = <MarketplaceStage, List<String>>{
  MarketplaceStage.confirmed: ['paid'],
  MarketplaceStage.preparing: ['procuring', 'procure_started', 'awaiting_parcels', 'at_warehouse', 'ready_to_ship'],
  MarketplaceStage.onTheWay: ['shipped', 'out_for_delivery'],
  MarketplaceStage.delivered: ['delivered'],
};

/// Maps an order's backend status and timeline onto the four steps. A stage counts as reached when the status is at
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
