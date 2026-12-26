// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/network/kinan_api_client.dart';

/// The shipping terms of ONE offer, written by the server (src/ship/terms.js): who pays import duty and tax, and what the
/// price covers. The app never works them out itself.
class ShipTerms {
  const ShipTerms({
    this.incoterm,
    this.confirmed = false,
    this.label = 'Shipping terms unconfirmed',
    this.note = '',
    this.included = const [],
    this.excluded = const [],
  });

  /// `DDP`, `DAP`, `EXW`, or null when the carrier has not confirmed them.
  final String? incoterm;
  final bool confirmed;
  final String label;
  final String note;
  final List<String> included;
  final List<String> excluded;

  /// Duties are in the price, or none are due on this route.
  bool get dutiesCovered => confirmed && incoterm == 'DDP';

  static ShipTerms decode(JsonReader? r) => r == null
      ? const ShipTerms()
      : ShipTerms(
          incoterm: r.strOrNull('incoterm'),
          confirmed: r.strOrNull('status') == 'confirmed',
          label: r.strOrNull('label') ?? 'Shipping terms unconfirmed',
          note: r.strOrNull('note') ?? '',
          included: r.strings('included_labels'),
          excluded: r.strings('excluded_labels'),
        );
}
