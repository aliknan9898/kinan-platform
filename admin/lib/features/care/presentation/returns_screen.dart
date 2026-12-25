// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/admin_async.dart';
import '../../../core/admin_ui.dart';
import '../../../l10n/admin_localizations.dart';
import '../care_module.dart';

String returnStatusLabel(AdminLocalizations t, String s) => switch (s) {
  'requested' => t.returnRequested,
  'approved' => t.returnApproved,
  'rejected' => t.returnRejected,
  'refunding' => t.returnRefunding,
  'refunded' => t.returnRefunded,
  _ => s,
};

/// D7 Returns, read-only: who returns what and why. Decisions refund money and stay on the website.
class ReturnsScreen extends ConsumerWidget {
  const ReturnsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    return AdminSubPage(
      title: t.returnsTitle,
      child: adminAsync(
        ref.watch(returnsProvider),
        retry: () => ref.invalidate(returnsProvider),
        data: (items) => KPage(
          key: const Key('returns.list'),
          onRefresh: () => ref.refresh(returnsProvider.future),
          children: [
            const SizedBox(height: AppSpacing.md),
            const WebsiteActionNote(adminTab: 'returns'),
            const SizedBox(height: AppSpacing.md),
            if (items.isEmpty)
              KEmptyState(key: const Key('returns.empty'), art: KArt.parcel, title: t.noReturns)
            else
              for (final r in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                  child: KPanel(
                    key: Key('return.${r.id}'),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(r.reason, style: type.body(weight: FontWeight.w700)),
                            ),
                            KPill(
                              returnStatusLabel(t, r.status),
                              key: Key('return.${r.id}.status'),
                              tone: r.open ? PillTone.warn : (r.status == 'rejected' ? PillTone.neutral : PillTone.ok),
                            ),
                          ],
                        ),
                        for (final i in r.items)
                          Text('\u2066${i.qty}×\u2069 ${i.title}${i.shop.isEmpty ? '' : ' · ${i.shop}'}', style: type.body(size: 13)),
                        if (r.note.isNotEmpty) ...[const SizedBox(height: 4), Text(r.note, style: type.body(size: 13, color: k.muted))],
                        const SizedBox(height: 4),
                        Text(
                          [
                            adminMoney(r.valueMinor / 100, r.currency),
                            if (r.buyer.isNotEmpty) r.buyer,
                            if (r.createdAt != null) adminTime(r.createdAt!),
                          ].join(' · '),
                          style: type.body(size: 12, color: k.muted),
                        ),
                      ],
                    ),
                  ),
                ),
          ],
        ),
      ),
    );
  }
}
