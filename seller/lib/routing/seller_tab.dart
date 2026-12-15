// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The website's mobile tab bar (`NAV`, eBay and "Add product" stay on the website for now).
enum SellerTab { dashboard, products, orders, earnings, account }

final sellerTabProvider = NotifierProvider.autoDispose<SellerTabController, SellerTab>(SellerTabController.new);

class SellerTabController extends Notifier<SellerTab> {
  @override
  SellerTab build() => SellerTab.dashboard;
  void show(SellerTab tab) => state = tab;
}
