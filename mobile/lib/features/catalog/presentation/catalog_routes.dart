// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';

import 'catalog_screens.dart';
import 'product_screen.dart';

/// Page routes of the storefront. The names map pages to the "Shop" tab (core/ui/shell_tab.dart).
abstract final class CatalogRoutes {
  static Route<void> _page(String name, Widget page) => MaterialPageRoute<void>(
    settings: RouteSettings(name: name),
    builder: (_) => page,
  );

  static Route<void> product(String id) => _page('/product', ProductScreen(listingId: id));
  static Route<void> shop(String id) => _page('/shop', ShopScreen(shopId: id));
  static Route<void> shops() => _page('/shops', const ShopsScreen());
  static Route<void> search(String q) => _page('/search', SearchResultsScreen(query: q));
  static Route<void> category(String id) => _page('/category', CategoryScreen(categoryId: id));
  static Route<void> collection(String id, {String? group}) => _page('/collection', CollectionScreen(collectionId: id, group: group));
  static Route<void> deals() => _page('/deals', const DealsScreen());
}
