// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/network/api_client.dart';

import '../../../core/admin_paths.dart';
import '../../../core/json_read.dart';
import '../domain/money.dart';

/// Reads only. The compliance check (tool/check_admin_compliance.py) refuses money-moving routes in this app.
class MoneyRepositoryImpl implements MoneyRepository {
  MoneyRepositoryImpl(this.api);
  final ApiClient api;

  @override
  Future<List<Payout>> payouts() async {
    final r = await api.get<List<dynamic>>(AdminPaths.payouts);
    return [
      for (final j in r)
        if (j is Map<String, dynamic>)
          Payout(
            id: J.s(j['id']),
            shop: J.s(j['shop']),
            status: J.s(j['status']),
            currency: J.currency(j['currency']),
            amountMinor: J.minor(j['amount']),
            feeMinor: J.minor(j['fee']),
            netMinor: j['net'] is num ? J.minor(j['net']) : J.minor(j['amount']) - J.minor(j['fee']),
            createdAt: J.time(j['created_at']),
          ),
    ];
  }

  @override
  Future<LedgerSummary> ledger() async {
    final r = await api.get<Map<String, dynamic>>(AdminPaths.ledger);
    final totals = J.map(r['totals']);
    return LedgerSummary(
      debitMinor: J.minor(totals['debit']),
      creditMinor: J.minor(totals['credit']),
      postings: J.i(totals['postings']),
      balanced: J.b(totals['balanced']),
      pendingApprovals: J.list(r['approvals']).length,
      recent: [
        for (final e in J.list(r['recent']).take(10))
          (description: J.s(e['description']), amountMinor: J.minor(e['amount_gbp']), at: J.time(e['at'])),
      ],
    );
  }
}
