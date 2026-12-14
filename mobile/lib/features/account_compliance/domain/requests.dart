// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';
import '../../cart_checkout/domain/cart_line.dart';

typedef ProductRequest = ({String id, String title, String status, String reply, String? listing, Money? quote});
typedef RequestDraft = ({String link, String title, String variant, String note, String price, int qty, String? country});

abstract interface class RequestRepository {
  Future<List<ProductRequest>> list();
  Future<void> create(RequestDraft draft, String key);
  Future<CartLine> accept(String id, String key);
}
