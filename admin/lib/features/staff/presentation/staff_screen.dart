// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/sections.dart';
import '../../../l10n/admin_localizations.dart';
import '../../access/access_module.dart';
import '../staff_module.dart';
import 'employee_screen.dart';

/// D9 Staff & access (owner only): employees, online now, their section grants at a glance.
class StaffScreen extends ConsumerStatefulWidget {
  const StaffScreen({super.key});

  @override
  ConsumerState<StaffScreen> createState() => _StaffScreenState();
}

class _StaffScreenState extends ConsumerState<StaffScreen> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final t = AdminLocalizations.of(context);
    final team = ref.watch(teamProvider);
    return switch (team) {
      AsyncData(:final value) => KPage(
        key: const Key('staff.list'),
        onRefresh: () => ref.refresh(teamProvider.future),
        children: [
          const SizedBox(height: AppSpacing.md),
          TextField(
            key: const Key('staff.search'),
            decoration: InputDecoration(prefixIcon: const Icon(Icons.search), hintText: t.searchStaff),
            onChanged: (v) => setState(() => _query = v.trim().toLowerCase()),
          ),
          const SizedBox(height: AppSpacing.md),
          if (value.isEmpty)
            KEmptyState(key: const Key('staff.empty'), art: KArt.identity, title: t.noEmployees, message: t.noEmployeesBody)
          else ...[
            for (final e in value.where((e) => _query.isEmpty || '${e.name} ${e.email}'.toLowerCase().contains(_query)))
              Padding(
                padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.sm),
                child: _EmployeeRow(e: e),
              ),
          ],
        ],
      ),
      AsyncError(:final error) when isForbidden(error) => NoAccessView(onBack: () => ref.invalidate(teamProvider)),
      AsyncError(:final error) => ErrorView(error: error, onRetry: () => ref.invalidate(teamProvider)),
      _ => const LoadingView(),
    };
  }
}

class _EmployeeRow extends StatelessWidget {
  const _EmployeeRow({required this.e});
  final Employee e;

  @override
  Widget build(BuildContext context) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final manage = e.access.values.where((v) => v == AccessLevel.manage).length;
    final view = e.access.values.where((v) => v == AccessLevel.view).length;
    final money = adminSections.any((s) => s.money && e.access.containsKey(s.id));
    final (String state, Color dot) = !e.active ? (t.suspended, k.bad) : (e.online ? (t.online, k.ok) : (t.offline, k.muted));
    return KPanel(
      key: Key('staff.${e.id}'),
      onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => EmployeeScreen(employee: e))),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(e.name.isEmpty ? e.email : e.name, style: type.body(weight: FontWeight.w700)),
                Text(
                  e.email,
                  style: type.body(size: 13, color: k.muted),
                  textDirection: TextDirection.ltr,
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      state,
                      key: Key('staff.${e.id}.state'),
                      style: type.body(size: 12, color: k.muted),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Wrap(
            spacing: 6,
            runSpacing: 4,
            alignment: WrapAlignment.end,
            children: [
              if (money) const MoneyBadge(),
              if (manage > 0) const LevelPill(AccessLevel.manage),
              if (view > 0) const LevelPill(AccessLevel.view),
              if (e.editable && manage + view == 0) const LevelPill(AccessLevel.none),
            ],
          ),
        ],
      ),
    );
  }
}
