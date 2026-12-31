// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/l10n/european_text.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/seller_localizations.dart';
import '../domain/manual_product.dart';

/// Website `catSelect()`: the shop's categories in the seller's language. Empty until one is chosen.
class CategoryField extends StatelessWidget {
  const CategoryField({super.key, required this.fieldKey, required this.categories, required this.value, required this.onChanged});
  final Key fieldKey;
  final List<ProductCategory> categories;
  final String value;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    return KField(
      label: t.category,
      child: DropdownButton<String>(
        key: fieldKey,
        isExpanded: true,
        value: value,
        items: [
          DropdownMenuItem(value: '', child: Text(t.choose)),
          for (final c in categories)
            DropdownMenuItem(value: c.id, child: Text(lang == 'ar' && c.ar.isNotEmpty ? c.ar : europeanText(c.en, lang) ?? c.en)),
        ],
        onChanged: (v) => onChanged(v ?? ''),
      ),
    );
  }
}
