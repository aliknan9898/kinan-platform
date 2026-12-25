// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:kinan_shop/features/orders_tracking/domain/marketplace_stage.dart';

void main() {
  List<bool> reached(String status, [Map<String, DateTime?> t = const {}]) => marketplaceStages(status, t).map((s) => s.reached).toList();

  test('exactly the four token stages, in order', () {
    expect(MarketplaceStage.values.length, KinanTracking.marketplace.length);
    expect(KinanTracking.marketplace.map((s) => s.key).toList(), ['paid', 'preparing', 'shipped', 'delivered']);
  });

  test('backend statuses map onto the stages', () {
    expect(reached('paid'), [true, false, false, false]);
    expect(reached('procuring'), [true, true, false, false]);
    expect(reached('awaiting_parcels'), [true, true, false, false]);
    expect(reached('ready_to_ship'), [true, true, false, false]);
    expect(reached('shipped'), [true, true, true, false]);
    expect(reached('delivered'), everyElement(isTrue));
  });

  test('a carrier "out for delivery" event belongs to the shipped stage and gives its time when there is no other', () {
    final at = DateTime.utc(2026, 12, 21, 8);
    final s = marketplaceStages('shipped', {'out_for_delivery': at});
    expect(s.map((x) => x.reached).toList(), [true, true, true, false]);
    expect(s[2].at, at);
    expect(marketplaceStages('ready_to_ship', {'out_for_delivery': at}).map((x) => x.reached).toList(), [true, true, true, false]);
  });

  test('unpaid, cancelled and refunded orders reach nothing', () {
    for (final st in ['pending_payment', 'cancelled', 'refunded']) {
      expect(reached(st, {'paid': DateTime.utc(2026)}), everyElement(isFalse), reason: st);
    }
  });
}
