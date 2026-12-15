// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';

/// `moneySvc.sellerBalance`: where the seller's money is. Payouts are decided by Kinan on the server.
class SellerBalance {
  const SellerBalance({
    required this.pending,
    required this.available,
    required this.requested,
    required this.withdrawn,
    required this.minWithdrawal,
  });

  /// Order paid, not delivered yet.
  final Money pending;

  /// Delivered and the return window has ended.
  final Money available;

  /// A withdrawal the seller asked for, not sent yet.
  final Money requested;
  final Money withdrawn;
  final Money minWithdrawal;

  bool get canWithdraw => available.minor > 0 && available.minor >= minWithdrawal.minor;
}

/// One ledger line (website earnings table).
class LedgerEntry {
  const LedgerEntry({
    required this.type,
    required this.status,
    required this.net,
    required this.gross,
    required this.commission,
    required this.cost,
    this.orderId,
    this.at,
  });
  final String type;

  /// `pending_payout` (on the way), `payable` (available), `paid`.
  final String status;
  final Money net;
  final Money gross;
  final Money commission;
  final Money cost;
  final String? orderId;
  final DateTime? at;
}

class Payout {
  const Payout({required this.status, required this.amount, this.at});

  /// `requested`, `processing`, `paid`, `declined`.
  final String status;
  final Money amount;
  final DateTime? at;
}

class SellerEarnings {
  const SellerEarnings({required this.balance, required this.entries, required this.payouts});
  final SellerBalance balance;
  final List<LedgerEntry> entries;
  final List<Payout> payouts;
}

abstract interface class SellerEarningsRepository {
  Future<SellerEarnings> earnings();

  /// `GET /api/seller/statement.pdf?from=&to=` (YYYY-MM-DD): the PDF bytes.
  Future<List<int>> statement({required String from, required String to});
}
