// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/network/api_client.dart';

import '../../../core/admin_paths.dart';
import '../../../core/json_read.dart';
import '../domain/inbox.dart';

class InboxRepositoryImpl implements InboxRepository {
  InboxRepositoryImpl(this.api);
  final ApiClient api;

  static AdminTask task(Map<String, dynamic> j) => AdminTask(
    id: J.s(j['id']),
    title: J.s(j['title']),
    notes: J.s(j['notes']),
    status: J.s(j['status']),
    priority: J.s(j['priority']),
    overdue: J.b(j['overdue']),
    source: J.s(j['source']),
    dueAt: J.time(j['due_at']),
  );

  @override
  Future<NotificationsPage> notifications() async {
    final r = await api.get<Map<String, dynamic>>(AdminPaths.notifications, query: {'tab': 'all', 'limit': '100'});
    return NotificationsPage(
      unread: J.i(J.map(r['counts'])['unread']),
      items: [
        for (final n in J.list(r['items']))
          AdminNotification(
            id: J.s(n['id']),
            type: J.s(n['type']),
            priority: J.s(n['priority']),
            title: J.s(n['title']),
            message: J.s(n['message']),
            read: J.b(n['is_read']),
            count: J.i(n['count']) < 1 ? 1 : J.i(n['count']),
            at: J.time(n['last_at'] ?? n['created_at']),
          ),
      ],
    );
  }

  @override
  Future<void> markRead(String id) => api.post<dynamic>(AdminPaths.notificationRead(id));

  @override
  Future<void> markAllRead() => api.post<dynamic>(AdminPaths.notificationsReadAll, data: {'tab': 'all'});

  @override
  Future<List<OpsException>> exceptions() async {
    final r = await api.get<Map<String, dynamic>>(AdminPaths.exceptions);
    return [
      for (final x in J.list(r['items']))
        OpsException(
          key: J.s(x['key']),
          area: J.s(x['area']),
          severity: J.s(x['severity']),
          title: J.s(x['title']),
          detail: J.s(x['detail']),
          assignee: J.s(x['assignee']),
          orderId: J.s(x['order_id']).isEmpty ? null : J.s(x['order_id']),
          at: J.time(x['at']),
        ),
    ];
  }

  @override
  Future<List<AdminTask>> tasks() async {
    final r = await api.get<Map<String, dynamic>>(AdminPaths.tasks, query: {'status': 'open'});
    return [for (final j in J.list(r['items'])) task(j)];
  }

  @override
  Future<AdminTask> createTask({required String title, required String priority, String notes = ''}) async =>
      task(await api.post<Map<String, dynamic>>(AdminPaths.tasks, data: {'title': title, 'priority': priority, 'notes': notes}));

  @override
  Future<AdminTask> setTaskStatus(String id, String status) async =>
      task(await api.patch<Map<String, dynamic>>(AdminPaths.task(id), data: {'status': status}));
}
