// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_line.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_merge.dart';

CartLine l(String id, int qty, {String sku = '', String title = ''}) => CartLine(listingId: id, mpSkuId: sku, qty: qty, title: title);

void main() {
  test('same product + variant becomes one line with the LARGER quantity (never the sum)', () {
    final m = mergeCarts([l('L1', 2, sku: 'a')], [l('L1', 3, sku: 'a')]);
    expect(m.lines, [l('L1', 3, sku: 'a')]);
    expect(mergeCarts([l('L1', 5)], [l('L1', 1)]).lines.single.qty, 5);
  });

  test('different variants of one product stay separate lines', () {
    final m = mergeCarts([l('L1', 1, sku: 'red')], [l('L1', 1, sku: 'blue')]);
    expect(m.lines.map((x) => x.key), ['L1|red', 'L1|blue']);
  });

  test('guest lines first, then the account lines in their order', () {
    final m = mergeCarts([l('G1', 1), l('G2', 1)], [l('A1', 1), l('G1', 1), l('A2', 1)]);
    expect(m.lines.map((x) => x.listingId), ['G1', 'G2', 'A1', 'A2']);
  });

  test('guest title wins; an empty guest title falls back to the account title', () {
    expect(mergeCarts([l('L1', 1, title: 'Guest')], [l('L1', 1, title: 'Account')]).lines.single.title, 'Guest');
    expect(mergeCarts([l('L1', 1)], [l('L1', 1, title: 'Account')]).lines.single.title, 'Account');
  });

  test('quantities clamped to 1..999, titles to 120 chars, lines without a product dropped', () {
    final m = mergeCarts([l('L1', 5000, title: 'x' * 200), l('L2', 0), l('', 3)], []);
    expect(m.lines.map((x) => (x.listingId, x.qty)), [('L1', 999), ('L2', 1)]);
    expect(m.lines.first.title.length, 120);
  });

  test('at most 100 lines (backend limit); the overflow is reported, guest lines kept first', () {
    final guest = [for (var i = 0; i < 60; i++) l('G$i', 1)];
    final account = [for (var i = 0; i < 60; i++) l('A$i', 1)];
    final m = mergeCarts(guest, account);
    expect(m.lines.length, 100);
    expect(m.dropped, 20);
    expect(m.lines.take(60).every((x) => x.listingId.startsWith('G')), isTrue);
  });

  test('idempotent: merging the result again with either side changes nothing', () {
    final guest = [l('L1', 2), l('L2', 1)];
    final account = [l('L1', 4), l('L3', 7)];
    final once = mergeCarts(guest, account).lines;
    expect(mergeCarts(guest, once).lines, once);
    expect(mergeCarts(once, account).lines, once);
    expect(mergeCarts(once, once).lines, once);
  });

  test('empty sides', () {
    expect(mergeCarts([], []).lines, isEmpty);
    expect(mergeCarts([l('L1', 1)], []).lines, [l('L1', 1)]);
    expect(mergeCarts([], [l('A', 2)]).lines, [l('A', 2)]);
  });
}
