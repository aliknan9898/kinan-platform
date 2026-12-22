// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// Tolerant readers for the `/api/warehouse/*` answers: a missing or wrong-typed field becomes an empty value, never a
/// crash. Money arrives in major units (`12.5`) and is kept in integer minor units (`1250`) from here on.
abstract final class J {
  static String s(Object? v) => v is String ? v : (v is num ? '$v' : '');
  static int i(Object? v) => v is num && v.isFinite ? v.toInt() : (v is String ? int.tryParse(v) ?? 0 : 0);
  static int minor(Object? v) {
    final n = v is num ? v : (v is String ? num.tryParse(v) : null);
    return n != null && n.isFinite ? (n * 100).round() : 0;
  }

  static bool b(Object? v) => v == true;
  static DateTime? time(Object? v) =>
      v is num ? DateTime.fromMillisecondsSinceEpoch(v.toInt()) : (v is String ? DateTime.tryParse(v)?.toLocal() : null);
  static Map<String, dynamic> map(Object? v) => v is Map<String, dynamic> ? v : const <String, dynamic>{};
  static List<Map<String, dynamic>> list(Object? v) => [
    for (final e in (v is List ? v : const []))
      if (e is Map<String, dynamic>) e,
  ];
  static String currency(Object? v) => (v is String && v.isNotEmpty ? v : 'gbp').toUpperCase();
}
