// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../core/admin_async.dart';
import '../core/sections.dart';
import '../features/access/access_module.dart';
import '../features/approvals/presentation/approvals_screen.dart';
import '../features/care/presentation/requests_screen.dart';
import '../features/care/presentation/returns_screen.dart';
import '../features/money/presentation/money_screen.dart';
import '../features/settings/presentation/settings_screen.dart';
import '../features/staff/presentation/staff_screen.dart';
import '../l10n/admin_localizations.dart';

/// One entry of the More tab: shown only when the account has the section (or is the owner, for Staff).
typedef MoreEntry = ({String id, IconData icon, String Function(AdminLocalizations) label, bool money, Widget Function() page});

/// Colour by meaning: approvals wait (yellow), returns are problems (red), money is yellow.
const moreTone = <String, KTone>{'approvals': KTone.yellow, 'returns': KTone.red, 'money': KTone.yellow};

List<MoreEntry> moreEntriesFor(AdminAccount a) => [
  if (a.sees('listings'))
    (id: 'approvals', icon: Icons.fact_check_outlined, label: (t) => t.approvalsTitle, money: false, page: () => const ApprovalsScreen()),
  if (a.sees('returns'))
    (id: 'returns', icon: Icons.assignment_return_outlined, label: (t) => t.returnsTitle, money: true, page: () => const ReturnsScreen()),
  if (a.sees('requests'))
    (id: 'requests', icon: Icons.manage_search_outlined, label: (t) => t.requestsTitle, money: false, page: () => const RequestsScreen()),
  if (a.sees('payouts') || a.sees('reports'))
    (id: 'money', icon: Icons.account_balance_outlined, label: (t) => t.moneyTitle, money: true, page: () => const MoneyScreen()),
  if (a.owner)
    (
      id: 'staff',
      icon: Icons.groups_outlined,
      label: (t) => t.tabStaff,
      money: false,
      page: () => Builder(
        builder: (c) => AdminSubPage(title: AdminLocalizations.of(c).tabStaff, child: const StaffScreen()),
      ),
    ),
  (
    id: 'settings',
    icon: Icons.settings_outlined,
    label: (t) => t.tabSettings,
    money: false,
    page: () => Builder(
      builder: (c) => AdminSubPage(title: AdminLocalizations.of(c).tabSettings, child: const SettingsScreen()),
    ),
  ),
];

class MoreScreen extends ConsumerWidget {
  const MoreScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final account = ref.watch(adminAccountProvider).value;
    if (account == null) return const SizedBox.shrink();
    return KPage(
      key: const Key('more'),
      children: [
        const SizedBox(height: AppSpacing.md),
        for (final e in moreEntriesFor(account))
          Padding(
            padding: const EdgeInsets.only(bottom: AppSpacing.sm),
            child: KPanel(
              key: Key('more.${e.id}'),
              onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => e.page())),
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 32),
                child: Row(
                  children: [
                    if (moreTone[e.id] case final tone?) KToneIcon(e.icon, tone: tone, size: 32) else Icon(e.icon, color: k.muted),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Text(e.label(t), style: type.body(weight: FontWeight.w600)),
                    ),
                    if (e.money) ...[const MoneyBadge(), const SizedBox(width: 6)],
                    Icon(Icons.chevron_right, color: k.muted),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}
