// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/csv_files.dart';
import '../../../l10n/seller_localizations.dart';
import '../../../l10n/server_text.dart';
import '../../auth/domain/seller_account.dart';
import '../../auth/seller_auth_module.dart';
import '../domain/product_csv.dart';
import '../domain/supplier_import.dart';
import '../products_module.dart';

/// Website "Upload a spreadsheet": many products from one CSV file. Unlike the website, the products are counted and
/// confirmed before anything is sent: a file sent twice adds its products twice.
class BulkUploadScreen extends ConsumerStatefulWidget {
  const BulkUploadScreen({super.key});

  @override
  ConsumerState<BulkUploadScreen> createState() => _BulkUploadScreenState();
}

class _BulkUploadScreenState extends ConsumerState<BulkUploadScreen> {
  List<Map<String, String>> _rows = const [];
  String _name = '';
  bool _busy = false;
  String? _error;
  BulkResult? _result;

  Future<void> _choose() async {
    final t = SellerLocalizations.of(context);
    setState(() {
      _busy = true;
      _error = null;
      _result = null;
      _rows = const [];
    });
    try {
      final file = await ref.read(csvPickerProvider)();
      if (file == null || !mounted) return;
      final rows = parseProductCsv(utf8.decode(file.bytes));
      setState(() {
        _name = file.name;
        if (rows.isEmpty) {
          _error = t.csvNoRows;
        } else if (rows.length > maxCsvRows) {
          _error = t.csvTooMany('$maxCsvRows');
        } else {
          _rows = rows;
        }
      });
    } on FormatException {
      if (mounted) setState(() => _error = t.csvNotText);
    } catch (e) {
      if (mounted) setState(() => _error = sellerErrorText(context, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _upload() async {
    final t = SellerLocalizations.of(context);
    final rows = _rows;
    setState(() {
      _busy = true;
      _error = null;
      // The file must be chosen again for another upload.
      _rows = const [];
    });
    try {
      final result = await ref.read(supplierImportRepositoryProvider).upload(rows);
      if (!mounted) return;
      setState(() => _result = result);
      ref.invalidate(sellerProductsProvider);
    } catch (e) {
      if (!mounted) return;
      final refused = e is ApiException && e.statusCode != null && e.statusCode! < 500;
      setState(() {
        // No answer: the server may have saved the products all the same.
        _error = refused ? sellerErrorText(context, e) : t.csvUnsure;
        if (refused) _rows = rows;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final shop = ref.watch(sellerShopProvider).value;
    final titles = {for (final r in _rows) r['title'] ?? ''};
    final result = _result;
    return Scaffold(
      appBar: AppBar(title: Text(t.uploadSpreadsheet)),
      body: KPage(
        children: [
          const SizedBox(height: AppSpacing.md),
          if (shop != null && shop.status != ShopStatus.active)
            KErrorText(t.shopNotActiveForProducts)
          else
            KPanel(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: AppSpacing.md,
                children: [
                  Text(t.csvIntro, style: type.body(size: 14)),
                  Text(t.csvColumns, style: type.body(size: 13, color: k.muted)),
                  Builder(
                    builder: (button) => KButton(
                      key: const Key('csv.template'),
                      label: t.csvTemplate,
                      variant: KButtonVariant.ghost,
                      onPressed: _busy
                          ? null
                          : () async {
                              final box = button.findRenderObject()! as RenderBox;
                              try {
                                await ref.read(csvSharerProvider)(
                                  productCsvTemplate,
                                  'kinan-products.csv',
                                  box.localToGlobal(Offset.zero) & box.size,
                                );
                              } catch (e) {
                                if (context.mounted) showKToast(context, sellerErrorText(context, e));
                              }
                            },
                    ),
                  ),
                  KButton(key: const Key('csv.choose'), label: t.csvChoose, busy: _busy, onPressed: _busy ? null : _choose),
                  if (_rows.isNotEmpty) ...[
                    Text(
                      t.csvFound(_name, '${_rows.length}', '${titles.length}'),
                      key: const Key('csv.found'),
                      style: type.body(size: 14, weight: FontWeight.w700),
                    ),
                    for (final title in titles.take(5)) Text('• $title', maxLines: 1, overflow: TextOverflow.ellipsis),
                    if (titles.length > 5) const Text('…'),
                    KButton(key: const Key('csv.upload'), label: t.submitForReview, block: true, onPressed: _busy ? null : _upload),
                  ],
                  if (_error != null) KErrorText(_error!, key: const Key('csv.error')),
                  if (result != null) ...[
                    Text(
                      t.csvCreated('${result.created}'),
                      key: const Key('csv.created'),
                      style: type.body(size: 14, weight: FontWeight.w700),
                    ),
                    if (result.failures.isNotEmpty) Text(t.csvFailed('${result.failures.length}')),
                    for (final f in result.failures)
                      Text(t.csvRow('${f.row}', f.title, serverText(f.error, lang)), style: type.body(size: 13, color: k.bad)),
                  ],
                ],
              ),
            ),
        ],
      ),
    );
  }
}
