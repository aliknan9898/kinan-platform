// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:kinan_shop/features/orders_tracking/domain/marketplace_stage.dart';

void main() {
  List<bool> reached(String status, [Map<String, DateTime?> t = const {}]) => marketplaceStages(status, t).map((s) => s.reached).toList();

  test('exactly the six token stages, in order', () {
    expect(MarketplaceStage.values.length, KinanTracking.marketplace.length);
    expect(KinanTracking.marketplace.map((s) => s.key).toList(), [
      'paid',
      'purchasing',
      'at_warehouse',
      'shipped',
      'out_for_delivery',
      'delivered',
    ]);
  });

  test('backend statuses map onto the stages', () {
    expect(reached('paid'), [true, false, false, false, false, false]);
    expect(reached('procuring'), [true, true, false, false, false, false]);
    expect(reached('awaiting_parcels'), [true, true, true, false, false, false]);
    expect(reached('ready_to_ship'), [true, true, true, false, false, false]);
    expect(reached('shipped'), [true, true, true, true, false, false]);
    expect(reached('delivered'), everyElement(isTrue));
  });

  test('a carrier "out for delivery" event moves a shipped order on, with its time', () {
    final at = DateTime.utc(2026, 12, 21, 8);
    final s = marketplaceStages('shipped', {'out_for_delivery': at});
    expect(s.map((x) => x.reached).toList(), [true, true, true, true, true, false]);
    expect(s[4].at, at);
  });

  test('unpaid, cancelled and refunded orders reach nothing', () {
    for (final st in ['pending_payment', 'cancelled', 'refunded']) {
      expect(reached(st, {'paid': DateTime.utc(2026)}), everyElement(isFalse), reason: st);
    }
  });
}
