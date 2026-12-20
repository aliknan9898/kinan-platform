// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The bottom tab bar of the v2 design (B1–B8): Home, Orders, Products, Earnings, More. "Add product" lives on Home and
/// on Products (it opens a sheet and is not a tab). The order of the values is the order of the tabs.
enum SellerTab { dashboard, orders, products, earnings, account }

final sellerTabProvider = NotifierProvider.autoDispose<SellerTabController, SellerTab>(SellerTabController.new);

class SellerTabController extends Notifier<SellerTab> {
  @override
  SellerTab build() => SellerTab.dashboard;
  void show(SellerTab tab) => state = tab;
}
