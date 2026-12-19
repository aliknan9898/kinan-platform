// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import 'kinan_ui.dart';

/// Four-item trust strip of the redesigned product page: delivery (DDP), returns, secure payment, product safety (GPSR).
///
/// The labels come from the caller (localized, and only claims the backend confirms for the product); this widget
/// adds no wording of its own.
class DdpTrustCluster extends StatelessWidget {
  const DdpTrustCluster({
    super.key,
    required this.deliveryLabel,
    required this.returnsLabel,
    required this.paymentLabel,
    required this.safetyLabel,
  });

  final String deliveryLabel;
  final String returnsLabel;
  final String paymentLabel;
  final String safetyLabel;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    final items = <(IconData, String)>[
      (Icons.local_shipping_outlined, deliveryLabel),
      (Icons.assignment_return_outlined, returnsLabel),
      (Icons.lock_outline, paymentLabel),
      (Icons.verified_user_outlined, safetyLabel),
    ];
    return KPanel(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final (icon, label) in items)
            Expanded(
              child: MergeSemantics(
                child: Padding(
                  padding: const EdgeInsetsDirectional.symmetric(horizontal: 2),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      ExcludeSemantics(child: Icon(icon, size: 20, color: k.jade)),
                      const SizedBox(height: 6),
                      Text(
                        label,
                        textAlign: TextAlign.center,
                        style: type.body(size: 11.5, color: k.ink2, height: 1.3),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
