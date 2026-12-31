// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';

import '../../../core/warehouse_ui.dart';
import '../../../l10n/warehouse_localizations.dart';
import '../domain/warehouse_models.dart';

/// "Kinan pays" becomes a promise to the customer ("Nothing to pay on delivery"), so it is asked twice.
Future<bool> confirmDuty(BuildContext context, DutyPayer duty) async =>
    duty != DutyPayer.kinan || await askConfirm(context, WarehouseLocalizations.of(context).dutyAsk);

class DutyDropdown extends StatelessWidget {
  const DutyDropdown({super.key, required this.value, required this.onChanged});
  final DutyPayer value;
  final ValueChanged<DutyPayer>? onChanged;

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    return DropdownButton<DutyPayer>(
      value: value,
      isExpanded: true,
      items: [
        for (final (d, label) in [(DutyPayer.unknown, t.dutyUnsure), (DutyPayer.kinan, t.dutyKinan), (DutyPayer.customer, t.dutyCustomer)])
          DropdownMenuItem(
            value: d,
            child: Text(label, overflow: TextOverflow.ellipsis),
          ),
      ],
      onChanged: onChanged == null ? null : (d) => onChanged!(d ?? DutyPayer.unknown),
    );
  }
}
