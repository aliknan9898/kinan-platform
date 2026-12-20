// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/network/api_client.dart';

import '../../../core/admin_paths.dart';
import '../../access/domain/admin_account.dart';
import '../domain/staff.dart';

class StaffRepositoryImpl implements StaffRepository {
  StaffRepositoryImpl(this.api);
  final ApiClient api;

  static String _s(Object? v) => v is String ? v : '';
  static DateTime? _time(Object? v) => v is num ? DateTime.fromMillisecondsSinceEpoch(v.toInt()) : null;

  static Employee employee(Map<String, dynamic> j) => Employee(
    id: '${j['id'] ?? ''}',
    name: _s(j['name']),
    email: _s(j['email']),
    role: _s(j['role']),
    active: j['status'] == 'active',
    online: j['online'] == true,
    lastSeen: _time(j['last_seen']),
    access: {
      if (j['access'] case final Map<String, dynamic> m)
        for (final e in m.entries)
          if (accessLevelOf(e.value) != AccessLevel.none) e.key: accessLevelOf(e.value),
    },
  );

  @override
  Future<List<Employee>> team() async {
    final r = await api.get<List<dynamic>>(AdminPaths.team);
    return [
      for (final j in r)
        if (j is Map<String, dynamic>) employee(j),
    ];
  }

  @override
  Future<List<SectionInfo>> sections() async {
    final r = await api.get<List<dynamic>>(AdminPaths.sections);
    return [
      for (final j in r)
        if (j is Map<String, dynamic>)
          SectionInfo(
            id: _s(j['id']),
            label: _s(j['label']),
            labelAr: _s(j['label_ar']),
            money: j['money'] == true,
            canManage: j['can_manage'] == true,
          ),
    ];
  }

  @override
  Future<Employee> save(Employee e, {required bool active, required Map<String, AccessLevel> access}) async {
    final r = await api.patch<Map<String, dynamic>>(
      AdminPaths.employee(e.id),
      data: {
        'status': active ? 'active' : 'suspended',
        'access': {
          for (final a in access.entries)
            if (a.value != AccessLevel.none) a.key: a.value.name,
        },
      },
    );
    // PATCH answers the employee without presence: keep what the list showed.
    final saved = employee(r);
    return Employee(
      id: saved.id,
      name: saved.name,
      email: saved.email,
      role: saved.role,
      active: saved.active,
      online: saved.active && e.online,
      lastSeen: e.lastSeen,
      access: saved.access,
    );
  }

  @override
  Future<List<ActivityEntry>> activity(String id) async {
    final r = await api.get<List<dynamic>>(AdminPaths.activity(id));
    return [
      for (final j in r)
        if (j is Map<String, dynamic> && _time(j['at']) != null)
          ActivityEntry(
            at: _time(j['at'])!,
            method: _s(j['method']),
            path: _s(j['path']),
            status: j['status'] is num ? (j['status'] as num).toInt() : 0,
          ),
    ];
  }
}
