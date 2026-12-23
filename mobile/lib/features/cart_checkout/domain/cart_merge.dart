// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'cart_line.dart';

/// Result of [mergeCarts].
class MergedCart {
  const MergedCart(this.lines, {this.dropped = 0});
  final List<CartLine> lines;

  /// Lines that did not fit under [CartLine.maxLines] (oldest account lines go first).
  final int dropped;
}

/// Merges the guest cart into the account's cart when the customer signs in. Pure and deterministic.
///
/// Policy (owner decision, see docs/API_CONTRACT.md):
///  * same product + variant → ONE line with the LARGER quantity (not the sum): the guest usually re-added what the
///    account already held, and running the merge twice (retry, second device) can never double a quantity;
///  * the guest's lines come first (what the customer just chose), then the account's other lines in their order;
///  * a non-empty guest title wins; quantities are clamped to 1..999; at most 100 lines (the backend limit).
MergedCart mergeCarts(List<CartLine> guest, List<CartLine> account) {
  final out = <String, CartLine>{};
  void add(CartLine l) {
    if (l.listingId.isEmpty) return;
    final qty = l.qty.clamp(1, CartLine.maxQty);
    final title = l.title.length > CartLine.maxTitle ? l.title.substring(0, CartLine.maxTitle) : l.title;
    final existing = out[l.key];
    if (existing == null) {
      out[l.key] = l.copyWith(qty: qty, title: title);
    } else {
      out[l.key] = existing.copyWith(
        qty: qty > existing.qty ? qty : existing.qty,
        title: existing.title.isEmpty ? title : existing.title, // guest lines were added first
      );
    }
  }

  for (final l in guest) {
    add(l);
  }
  for (final l in account) {
    add(l);
  }
  final all = out.values.toList();
  if (all.length <= CartLine.maxLines) return MergedCart(all);
  return MergedCart(all.sublist(0, CartLine.maxLines), dropped: all.length - CartLine.maxLines);
}
