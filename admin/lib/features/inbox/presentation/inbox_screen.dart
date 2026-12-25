// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/admin_async.dart';
import '../../../core/admin_errors.dart';
import '../../../l10n/admin_localizations.dart';
import '../../access/access_module.dart';
import '../inbox_module.dart';

enum InboxPane { notifications, exceptions, tasks }

const _section = {InboxPane.notifications: 'notifications', InboxPane.exceptions: 'exceptions', InboxPane.tasks: 'tasks'};

List<InboxPane> inboxPanesFor(AdminAccount a) => [
  for (final p in InboxPane.values)
    if (a.sees(_section[p]!)) p,
];

final inboxPaneProvider = NotifierProvider.autoDispose<InboxPaneController, InboxPane?>(InboxPaneController.new);

class InboxPaneController extends Notifier<InboxPane?> {
  @override
  InboxPane? build() => null;
  void show(InboxPane p) => state = p;
}

/// D5 tasks + D6 notifications and exceptions, one tab with a pane per section the account may see.
class InboxScreen extends ConsumerWidget {
  const InboxScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final account = ref.watch(adminAccountProvider).value;
    if (account == null) return const SizedBox.shrink();
    final panes = inboxPanesFor(account);
    if (panes.isEmpty) return const SizedBox.shrink();
    final chosen = ref.watch(inboxPaneProvider);
    final pane = panes.contains(chosen) ? chosen! : panes.first;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (panes.length > 1)
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.lg, AppSpacing.sm, AppSpacing.lg, 0),
            child: KSegmented<InboxPane>(
              key: const Key('inbox.panes'),
              values: panes,
              labels: [
                for (final p in panes)
                  switch (p) {
                    InboxPane.notifications => t.notificationsTitle,
                    InboxPane.exceptions => t.exceptionsTitle,
                    InboxPane.tasks => t.tasksTitle,
                  },
              ],
              selected: pane,
              onChanged: ref.read(inboxPaneProvider.notifier).show,
            ),
          ),
        Expanded(
          child: switch (pane) {
            InboxPane.notifications => _Notifications(canManage: account.levelFor('notifications') == AccessLevel.manage),
            InboxPane.exceptions => const _Exceptions(),
            InboxPane.tasks => _Tasks(canManage: account.levelFor('tasks') == AccessLevel.manage),
          },
        ),
      ],
    );
  }
}

PillTone _priorityTone(String p) => switch (p) {
  'critical' || 'high' => PillTone.bad,
  'warning' || 'medium' => PillTone.warn,
  _ => PillTone.neutral,
};

class _Notifications extends ConsumerWidget {
  const _Notifications({required this.canManage});
  final bool canManage;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    Future<void> act(Future<void> Function() call) async {
      try {
        await call();
      } catch (e) {
        if (context.mounted) {
          final message = adminErrorText(AppLocalizations.of(context), t, ref.read(appLanguageProvider), e);
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
        }
      }
      ref.invalidate(notificationsProvider);
    }

    return adminAsync(
      ref.watch(notificationsProvider),
      retry: () => ref.invalidate(notificationsProvider),
      data: (page) => KPage(
        key: const Key('notifications.list'),
        onRefresh: () => ref.refresh(notificationsProvider.future),
        children: [
          const SizedBox(height: AppSpacing.sm),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: AppSpacing.sm,
            children: [
              Text(
                t.unreadCount(page.unread),
                key: const Key('notifications.unread'),
                style: type.body(color: k.muted),
              ),
              if (canManage && page.unread > 0)
                KButton(
                  key: const Key('notifications.readAll'),
                  label: t.markAllRead,
                  variant: KButtonVariant.quiet,
                  small: true,
                  onPressed: () => act(ref.read(inboxRepositoryProvider).markAllRead),
                ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          if (page.items.isEmpty)
            KEmptyState(key: const Key('notifications.empty'), art: KArt.bell, title: t.noNotifications)
          else
            for (final n in page.items)
              Padding(
                padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                child: KPanel(
                  key: Key('notification.${n.id}'),
                  color: n.read ? null : k.chip,
                  onTap: canManage && !n.read ? () => act(() => ref.read(inboxRepositoryProvider).markRead(n.id)) : null,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          if (!n.read) ...[
                            Container(
                              key: Key('notification.${n.id}.unread'),
                              width: 8,
                              height: 8,
                              decoration: BoxDecoration(color: k.jadeText, shape: BoxShape.circle),
                            ),
                            const SizedBox(width: 6),
                          ],
                          Expanded(
                            child: Text(
                              n.count > 1 ? '${n.title} (×${n.count})' : n.title,
                              style: type.body(weight: n.read ? FontWeight.w500 : FontWeight.w700),
                            ),
                          ),
                          if (n.priority == 'critical' || n.priority == 'warning')
                            KPill(n.priority == 'critical' ? t.critical : t.warning, tone: _priorityTone(n.priority)),
                        ],
                      ),
                      if (n.message.isNotEmpty) ...[const SizedBox(height: 4), Text(n.message, style: type.body(size: 13, color: k.muted))],
                      if (n.at != null) ...[const SizedBox(height: 4), Text(adminTime(n.at!), style: type.body(size: 12, color: k.muted))],
                    ],
                  ),
                ),
              ),
        ],
      ),
    );
  }
}

class _Exceptions extends ConsumerWidget {
  const _Exceptions();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    return adminAsync(
      ref.watch(exceptionsProvider),
      retry: () => ref.invalidate(exceptionsProvider),
      data: (items) => KPage(
        key: const Key('exceptions.list'),
        onRefresh: () => ref.refresh(exceptionsProvider.future),
        children: [
          const SizedBox(height: AppSpacing.sm),
          if (items.isEmpty)
            KEmptyState(key: const Key('exceptions.empty'), art: KArt.security, title: t.noExceptions, message: t.noExceptionsBody)
          else ...[
            Text(t.exceptionsSummary(items.length, items.where((x) => x.urgent).length), style: type.body(color: k.muted)),
            const SizedBox(height: AppSpacing.sm),
            for (final x in items)
              Padding(
                padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                child: KPanel(
                  key: Key('exception.${x.key}'),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Text(x.title, style: type.body(weight: FontWeight.w700)),
                          ),
                          if (x.urgent) KPill(t.urgent, tone: PillTone.bad),
                        ],
                      ),
                      if (x.detail.isNotEmpty) ...[const SizedBox(height: 4), Text(x.detail, style: type.body(size: 13, color: k.muted))],
                      const SizedBox(height: 4),
                      Text(
                        [x.area, if (x.assignee.isNotEmpty) t.assignedTo(x.assignee), if (x.at != null) adminTime(x.at!)].join(' · '),
                        style: type.body(size: 12, color: k.muted),
                      ),
                    ],
                  ),
                ),
              ),
            const WebsiteActionNote(adminTab: 'exceptions'),
          ],
        ],
      ),
    );
  }
}

String taskStatusLabel(AdminLocalizations t, String s) => switch (s) {
  'in_progress' => t.taskInProgress,
  'blocked' => t.taskBlocked,
  'completed' => t.taskCompleted,
  _ => t.taskPending,
};

String taskPriorityLabel(AdminLocalizations t, String p) => switch (p) {
  'high' => t.priorityHigh,
  'low' => t.priorityLow,
  _ => t.priorityMedium,
};

class _Tasks extends ConsumerWidget {
  const _Tasks({required this.canManage});
  final bool canManage;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    Future<void> act(Future<void> Function() call) async {
      try {
        await call();
      } catch (e) {
        if (context.mounted) {
          final message = adminErrorText(AppLocalizations.of(context), t, ref.read(appLanguageProvider), e);
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
        }
      }
      ref.invalidate(tasksProvider);
    }

    return adminAsync(
      ref.watch(tasksProvider),
      retry: () => ref.invalidate(tasksProvider),
      data: (items) => KPage(
        key: const Key('tasks.list'),
        onRefresh: () => ref.refresh(tasksProvider.future),
        children: [
          const SizedBox(height: AppSpacing.sm),
          if (canManage)
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: KButton(
                key: const Key('tasks.add'),
                label: t.newTask,
                small: true,
                onPressed: () async {
                  final created = await showDialog<({String title, String priority})>(context: context, builder: (_) => const _NewTask());
                  if (created != null) {
                    await act(() => ref.read(inboxRepositoryProvider).createTask(title: created.title, priority: created.priority));
                  }
                },
              ),
            ),
          const SizedBox(height: AppSpacing.sm),
          if (items.isEmpty)
            KEmptyState(key: const Key('tasks.empty'), art: KArt.booked, title: t.noTasks, message: t.noTasksBody)
          else
            for (final task in items)
              Padding(
                padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                child: KPanel(
                  key: Key('task.${task.id}'),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(task.title, style: type.body(weight: FontWeight.w700)),
                      if (task.notes.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(task.notes, style: type.body(size: 13, color: k.muted)),
                      ],
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 6,
                        runSpacing: 4,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          KPill(taskStatusLabel(t, task.status), key: Key('task.${task.id}.status')),
                          KPill(taskPriorityLabel(t, task.priority), tone: _priorityTone(task.priority)),
                          if (task.overdue) KPill(t.overdue, tone: PillTone.bad),
                          if (task.dueAt != null) Text(adminTime(task.dueAt!), style: type.body(size: 12, color: k.muted)),
                        ],
                      ),
                      if (canManage && !task.done) ...[
                        const SizedBox(height: AppSpacing.sm),
                        Wrap(
                          spacing: AppSpacing.sm,
                          children: [
                            if (task.status != 'in_progress')
                              KButton(
                                key: Key('task.${task.id}.start'),
                                label: t.taskStart,
                                variant: KButtonVariant.ghost,
                                small: true,
                                onPressed: () => act(() => ref.read(inboxRepositoryProvider).setTaskStatus(task.id, 'in_progress')),
                              ),
                            KButton(
                              key: Key('task.${task.id}.done'),
                              label: t.taskDone,
                              small: true,
                              onPressed: () => act(() => ref.read(inboxRepositoryProvider).setTaskStatus(task.id, 'completed')),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              ),
        ],
      ),
    );
  }
}

class _NewTask extends StatefulWidget {
  const _NewTask();
  @override
  State<_NewTask> createState() => _NewTaskState();
}

class _NewTaskState extends State<_NewTask> {
  final _title = TextEditingController();
  String _priority = 'medium';

  @override
  void dispose() {
    _title.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = AdminLocalizations.of(context);
    return AlertDialog(
      title: Text(t.newTask),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            key: const Key('task.title'),
            controller: _title,
            maxLength: 200,
            decoration: InputDecoration(labelText: t.taskTitle),
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: AppSpacing.sm),
          KSegmented<String>(
            key: const Key('task.priority'),
            values: taskPriorities,
            labels: [for (final p in taskPriorities) taskPriorityLabel(t, p)],
            selected: _priority,
            onChanged: (p) => setState(() => _priority = p),
          ),
        ],
      ),
      actions: [
        TextButton(key: const Key('task.cancel'), onPressed: () => Navigator.pop(context), child: KActionLabel(t.cancel)),
        FilledButton(
          key: const Key('task.create'),
          onPressed: _title.text.trim().isEmpty ? null : () => Navigator.pop(context, (title: _title.text.trim(), priority: _priority)),
          child: KActionLabel(t.create, filled: true),
        ),
      ],
    );
  }
}
