// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// A seller's withdrawal request (`GET /api/admin/payouts`). Read-only: paying or refusing moves money and stays
/// on the website until the owner approves wiring it.
class Payout {
  const Payout({
    required this.id,
    required this.shop,
    required this.status,
    required this.currency,
    required this.amountMinor,
    required this.feeMinor,
    required this.netMinor,
    this.createdAt,
  });
  final String id;
  final String shop;

  /// requested / paid / rejected (server).
  final String status;
  final String currency;
  final int amountMinor;
  final int feeMinor;
  final int netMinor;
  final DateTime? createdAt;
  bool get waiting => status == 'requested';
}

/// The double-entry ledger at a glance (`GET /api/admin/ledger`), GBP.
class LedgerSummary {
  const LedgerSummary({
    required this.debitMinor,
    required this.creditMinor,
    required this.postings,
    required this.balanced,
    required this.pendingApprovals,
    required this.recent,
  });
  final int debitMinor;
  final int creditMinor;
  final int postings;
  final bool balanced;

  /// Supplier purchases waiting for the owner's approval.
  final int pendingApprovals;
  final List<({String description, int amountMinor, DateTime? at})> recent;
}

abstract interface class MoneyRepository {
  Future<List<Payout>> payouts();
  Future<LedgerSummary> ledger();
}
