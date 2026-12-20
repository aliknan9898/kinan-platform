// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../access/domain/admin_account.dart';

/// One employee in the owner's Staff list (`GET /api/admin/team`). The owner is never in the list.
class Employee {
  const Employee({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    required this.active,
    required this.online,
    required this.access,
    this.lastSeen,
  });

  final String id;
  final String name;
  final String email;
  final String role;
  final bool active;
  final bool online;
  final DateTime? lastSeen;
  final Map<String, AccessLevel> access;

  /// Only `operator` accounts have per-section grants; the older fixed roles keep their role's access.
  bool get editable => role == 'operator';
}

/// A section as the server describes it to the owner (`GET /api/admin/staff-access`).
class SectionInfo {
  const SectionInfo({required this.id, required this.label, required this.labelAr, required this.money, required this.canManage});
  final String id;
  final String label;
  final String labelAr;
  final bool money;

  /// False when the section has nothing to act on: Manage is not offered.
  final bool canManage;
}

/// One line of an employee's activity log (`GET /api/admin/team/:id/activity`). The IP address is not shown.
class ActivityEntry {
  const ActivityEntry({required this.at, required this.method, required this.path, required this.status});
  final DateTime at;
  final String method;
  final String path;
  final int status;
}

abstract interface class StaffRepository {
  Future<List<Employee>> team();
  Future<List<SectionInfo>> sections();

  /// Saves status and section grants (`PATCH /api/admin/team/:id`); returns the stored employee.
  Future<Employee> save(Employee e, {required bool active, required Map<String, AccessLevel> access});
  Future<List<ActivityEntry>> activity(String id);
}
