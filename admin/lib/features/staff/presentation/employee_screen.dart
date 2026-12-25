// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/admin_errors.dart';
import '../../../core/sections.dart';
import '../../../l10n/admin_localizations.dart';
import '../../access/access_module.dart';
import '../staff_module.dart';

/// One employee: active / suspended, the per-section access editor (No access / View / Manage; Money sections ask
/// before they are granted) and the activity log. Saved together with one PATCH; nothing changes until Save.
class EmployeeScreen extends ConsumerStatefulWidget {
  const EmployeeScreen({super.key, required this.employee});
  final Employee employee;

  @override
  ConsumerState<EmployeeScreen> createState() => _EmployeeScreenState();
}

class _EmployeeScreenState extends ConsumerState<EmployeeScreen> {
  late Employee _e = widget.employee;
  late Map<String, AccessLevel> _access = {..._e.access};
  late bool _active = _e.active;
  bool _saving = false;
  String? _error;

  bool get _dirty =>
      _active != _e.active || adminSections.any((s) => (_access[s.id] ?? AccessLevel.none) != (_e.access[s.id] ?? AccessLevel.none));

  Future<void> _set(SectionInfo s, AccessLevel level) async {
    final t = AdminLocalizations.of(context);
    final before = _access[s.id] ?? AccessLevel.none;
    if (s.money && before == AccessLevel.none && level != AccessLevel.none) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: Text(t.moneyGrantTitle),
          content: Text(t.moneyGrantBody(sectionLabel(t, s.id))),
          actions: [
            TextButton(key: const Key('money.cancel'), onPressed: () => Navigator.pop(c, false), child: KActionLabel(t.cancel)),
            FilledButton(
              key: const Key('money.confirm'),
              onPressed: () => Navigator.pop(c, true),
              child: KActionLabel(t.grant, filled: true),
            ),
          ],
        ),
      );
      if (ok != true) return;
    }
    setState(() => level == AccessLevel.none ? _access.remove(s.id) : _access[s.id] = level);
  }

  Future<void> _save() async {
    if (_saving || !_dirty) return;
    final t = AdminLocalizations.of(context);
    final shared = AppLocalizations.of(context);
    final language = ref.read(appLanguageProvider);
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final saved = await ref.read(staffRepositoryProvider).save(_e, active: _active, access: _access);
      ref.invalidate(teamProvider);
      if (!mounted) return;
      setState(() {
        _e = saved;
        _access = {...saved.access};
        _active = saved.active;
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t.saved)));
    } catch (e) {
      if (mounted) setState(() => _error = adminErrorText(shared, t, language, e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final sections = ref.watch(sectionsProvider);
    return Scaffold(
      appBar: AppBar(title: Text(_e.name.isEmpty ? _e.email : _e.name)),
      body: switch (sections) {
        AsyncData(:final value) => KPage(
          children: [
            const SizedBox(height: AppSpacing.md),
            KPanel(
              child: Material(
                type: MaterialType.transparency,
                child: SwitchListTile.adaptive(
                  key: const Key('employee.active'),
                  contentPadding: EdgeInsetsDirectional.zero,
                  title: Text(t.accountActive, style: type.body(weight: FontWeight.w600)),
                  subtitle: Text(_active ? t.activeBody : t.suspendedBody, style: type.body(size: 13, color: k.muted)),
                  value: _active,
                  onChanged: (v) => setState(() => _active = v),
                ),
              ),
            ),
            const SizedBox(height: AppSpacing.md),
            Text(t.sectionAccess, style: type.h2),
            const SizedBox(height: 4),
            Text(_e.editable ? t.sectionAccessBody : t.fixedRoleBody, style: type.body(size: 13, color: k.muted)),
            const SizedBox(height: AppSpacing.sm),
            if (_e.editable)
              for (final s in value)
                Padding(
                  key: Key('access.${s.id}'),
                  padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.sm),
                  child: KPanel(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(sectionLabel(t, s.id), style: type.body(weight: FontWeight.w600)),
                            ),
                            if (s.money) const MoneyBadge(),
                          ],
                        ),
                        const SizedBox(height: AppSpacing.sm),
                        _LevelPicker(
                          key: Key('access.${s.id}.level'),
                          value: _access[s.id] ?? AccessLevel.none,
                          canManage: s.canManage,
                          onChanged: (v) => _set(s, v),
                        ),
                      ],
                    ),
                  ),
                ),
            if (_error != null) ...[const SizedBox(height: AppSpacing.sm), KErrorText(_error!, key: const Key('employee.error'))],
            const SizedBox(height: AppSpacing.md),
            KButton(
              key: const Key('employee.save'),
              label: t.saveChanges,
              block: true,
              busy: _saving,
              onPressed: _dirty && !_saving ? _save : null,
            ),
            const SizedBox(height: AppSpacing.lg),
            Text(t.activityLog, style: type.h2),
            const SizedBox(height: AppSpacing.sm),
            _Activity(id: _e.id),
          ],
        ),
        AsyncError(:final error) when isForbidden(error) => NoAccessView(onBack: () => Navigator.of(context).maybePop()),
        AsyncError(:final error) => ErrorView(error: error, onRetry: () => ref.invalidate(sectionsProvider)),
        _ => const LoadingView(),
      },
    );
  }
}

/// No access / View / Manage, each a 48dp target; the colours of the design tokens follow the choice (with its word).
class _LevelPicker extends StatelessWidget {
  const _LevelPicker({super.key, required this.value, required this.canManage, required this.onChanged});
  final AccessLevel value;
  final bool canManage;
  final ValueChanged<AccessLevel> onChanged;

  @override
  Widget build(BuildContext context) {
    final t = AdminLocalizations.of(context);
    final levels = [AccessLevel.none, AccessLevel.view, if (canManage) AccessLevel.manage];
    return Row(
      children: [
        for (final (i, l) in levels.indexed) ...[
          if (i > 0) const SizedBox(width: 6),
          Expanded(
            child: Builder(
              builder: (context) {
                final selected = l == value;
                final c = levelColors(context, l);
                return Semantics(
                  selected: selected,
                  button: true,
                  child: InkWell(
                    key: Key('level.${l.name}'),
                    borderRadius: AppRadius.md,
                    onTap: selected ? null : () => onChanged(l),
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 48),
                      alignment: Alignment.center,
                      padding: const EdgeInsetsDirectional.symmetric(horizontal: 6),
                      decoration: BoxDecoration(
                        color: selected ? c.bg : Colors.transparent,
                        border: Border.all(color: selected ? c.border : context.k.lineControl, width: selected ? 2 : 1),
                        borderRadius: AppRadius.md,
                      ),
                      child: Text(
                        levelLabel(t, l),
                        textAlign: TextAlign.center,
                        style: KinanType.of(context).body(size: 13, weight: FontWeight.w600, color: selected ? c.ink : context.k.ink),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ],
    );
  }
}

class _Activity extends ConsumerWidget {
  const _Activity({required this.id});
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final dates = DateFormat('d MMM yyyy, HH:mm', ref.watch(appLanguageProvider));
    return switch (ref.watch(activityProvider(id))) {
      AsyncData(:final value) when value.isEmpty => Text(
        t.noActivity,
        key: const Key('activity.empty'),
        style: type.body(size: 14, color: k.muted),
      ),
      AsyncData(:final value) => Column(
        key: const Key('activity.list'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final a in value.take(50))
            Container(
              padding: const EdgeInsetsDirectional.symmetric(vertical: 8),
              decoration: BoxDecoration(
                border: BorderDirectional(bottom: BorderSide(color: k.line)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${a.method} ${a.path}',
                    textDirection: TextDirection.ltr,
                    style: type.body(size: 13, weight: FontWeight.w600),
                  ),
                  Text(
                    '${dates.format(a.at)} · ${a.status}',
                    style: type
                        .body(size: 12, color: a.status >= 400 ? k.bad : k.muted)
                        .copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
                  ),
                ],
              ),
            ),
        ],
      ),
      AsyncError(:final error) => ErrorView(error: error, onRetry: () => ref.invalidate(activityProvider(id))),
      _ => const LoadingView(),
    };
  }
}
