// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:material_ui/material_ui.dart';

import '../../l10n/seller_localizations.dart';
import '../catalog/catalog_module.dart';

import 'data/manual_product_repository_impl.dart';
import 'data/seller_products_repository_impl.dart';
import 'data/supplier_import_repository_impl.dart';
import 'domain/manual_product.dart';
import 'domain/product_prices.dart';
import 'domain/seller_product.dart';
import 'domain/supplier_import.dart';
import 'presentation/bulk_upload_screen.dart';
import 'presentation/link_import_screen.dart';
import 'presentation/manual_product_screen.dart';

final sellerProductsRepositoryProvider = Provider<SellerProductsRepository>(
  (ref) => SellerProductsRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

final sellerProductsProvider = FutureProvider.autoDispose.family<ProductsPage, (ProductFilter, int)>(
  (ref, q) => ref.watch(sellerProductsRepositoryProvider).page(q.$1, q.$2),
);

/// The price editor of one product.
final productPricesProvider = FutureProvider.autoDispose.family<ProductPrices, String>(
  (ref, id) => ref.watch(sellerProductsRepositoryProvider).prices(id),
);

final manualProductRepositoryProvider = Provider<ManualProductRepository>(
  (ref) => ManualProductRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

final supplierImportRepositoryProvider = Provider<SupplierImportRepository>(
  (ref) => SupplierImportRepositoryImpl(ref.watch(kinanApiClientProvider)),
);

/// The manual form's data: the categories and currency, plus the product when editing one.
final manualFormProvider = FutureProvider.autoDispose.family<(ManualFormConfig, ManualProduct), String?>((ref, id) async {
  final repo = ref.watch(manualProductRepositoryProvider);
  final config = await repo.config();
  final product = id == null ? const ManualProduct() : await repo.load(id);
  return (config, product);
});

/// Website "Add product" (`#/add`): a pasted link, the Kinan catalogue, the manual form or a spreadsheet.
Future<void> openAddProduct(BuildContext context) async {
  final t = SellerLocalizations.of(context);
  final navigator = Navigator.of(context);
  final choice = await showModalBottomSheet<int>(
    context: context,
    showDragHandle: true,
    builder: (c) => SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ListTile(
            key: const Key('add.link'),
            leading: const Icon(Icons.link),
            title: Text(t.addFromLink),
            onTap: () => Navigator.pop(c, 3),
          ),
          ListTile(
            key: const Key('add.catalog'),
            leading: const Icon(Icons.storefront_outlined),
            title: Text(t.kinanCatalogTitle),
            onTap: () => Navigator.pop(c, 0),
          ),
          ListTile(
            key: const Key('add.manual'),
            leading: const Icon(Icons.edit_note),
            title: Text(t.addManually),
            onTap: () => Navigator.pop(c, 1),
          ),
          ListTile(
            key: const Key('add.csv'),
            leading: const Icon(Icons.upload_file_outlined),
            title: Text(t.uploadSpreadsheet),
            onTap: () => Navigator.pop(c, 2),
          ),
        ],
      ),
    ),
  );
  switch (choice) {
    case 0:
      await navigator.push(MaterialPageRoute<void>(builder: (_) => const KinanCatalogScreen()));
    case 1:
      await navigator.push(MaterialPageRoute<bool>(builder: (_) => const ManualProductScreen()));
    case 2:
      await navigator.push(MaterialPageRoute<void>(builder: (_) => const BulkUploadScreen()));
    case 3:
      await navigator.push(MaterialPageRoute<void>(builder: (_) => const LinkImportScreen()));
  }
}
