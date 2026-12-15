// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// The website's statement presets (`#stp`), computed in UTC exactly like `setPeriod()` in seller.html.
enum StatementPeriod { thisMonth, lastMonth, last3Months, thisYear }

/// First and last day (UTC dates) of [period] on [now].
(DateTime from, DateTime to) statementRange(StatementPeriod period, DateTime now) {
  final n = now.toUtc();
  final today = DateTime.utc(n.year, n.month, n.day);
  return switch (period) {
    StatementPeriod.thisMonth => (DateTime.utc(n.year, n.month), today),
    // Day 0 of this month = the last day of the previous one (DateTime normalises it, like JavaScript's Date.UTC).
    StatementPeriod.lastMonth => (DateTime.utc(n.year, n.month - 1), DateTime.utc(n.year, n.month, 0)),
    StatementPeriod.last3Months => (DateTime.utc(n.year, n.month - 2), today),
    StatementPeriod.thisYear => (DateTime.utc(n.year), today),
  };
}

/// YYYY-MM-DD, the server's `from` / `to` format.
String isoDay(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
