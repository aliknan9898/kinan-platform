// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// `GET /api/admin/notifications` item.
class AdminNotification {
  const AdminNotification({
    required this.id,
    required this.type,
    required this.priority,
    required this.title,
    required this.message,
    required this.read,
    required this.count,
    this.at,
  });
  final String id;
  final String type;

  /// critical / warning / info (server).
  final String priority;
  final String title;
  final String message;
  final bool read;
  final int count;
  final DateTime? at;

  AdminNotification asRead() =>
      AdminNotification(id: id, type: type, priority: priority, title: title, message: message, read: true, count: count, at: at);
}

class NotificationsPage {
  const NotificationsPage({required this.items, required this.unread});
  final List<AdminNotification> items;
  final int unread;
}

/// `GET /api/admin/exceptions` item: something that went wrong and needs a person.
class OpsException {
  const OpsException({
    required this.key,
    required this.area,
    required this.severity,
    required this.title,
    required this.detail,
    required this.assignee,
    this.orderId,
    this.at,
  });
  final String key;
  final String area;
  final String severity;
  final String title;
  final String detail;
  final String assignee;
  final String? orderId;
  final DateTime? at;
  bool get urgent => severity == 'high';
}

const taskStatuses = ['pending', 'in_progress', 'blocked', 'completed'];
const taskPriorities = ['high', 'medium', 'low'];

/// `GET /api/admin/tasks` item.
class AdminTask {
  const AdminTask({
    required this.id,
    required this.title,
    required this.notes,
    required this.status,
    required this.priority,
    required this.overdue,
    required this.source,
    this.dueAt,
  });
  final String id;
  final String title;
  final String notes;
  final String status;
  final String priority;
  final bool overdue;
  final String source;
  final DateTime? dueAt;
  bool get done => status == 'completed';
}

abstract interface class InboxRepository {
  Future<NotificationsPage> notifications();
  Future<void> markRead(String id);
  Future<void> markAllRead();
  Future<List<OpsException>> exceptions();
  Future<List<AdminTask>> tasks();
  Future<AdminTask> createTask({required String title, required String priority, String notes = ''});
  Future<AdminTask> setTaskStatus(String id, String status);
}
