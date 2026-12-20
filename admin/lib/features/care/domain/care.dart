// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// A customer's return (`GET /api/admin/returns`). Read-only in the app: approving and refunding move money and
/// stay on the website until the owner approves wiring them.
class ReturnCase {
  const ReturnCase({
    required this.id,
    required this.status,
    required this.reason,
    required this.note,
    required this.buyer,
    required this.currency,
    required this.valueMinor,
    required this.items,
    this.createdAt,
  });
  final String id;
  final String status;
  final String reason;
  final String note;
  final String buyer;
  final String currency;
  final int valueMinor;
  final List<({String title, int qty, String shop})> items;
  final DateTime? createdAt;
  bool get open => status == 'requested';
}

/// A customer's "find this item for me" request (`GET /api/admin/requests`).
class ItemRequest {
  const ItemRequest({
    required this.id,
    required this.title,
    required this.link,
    required this.note,
    required this.qty,
    required this.status,
    required this.reply,
    required this.buyer,
    required this.platform,
    this.createdAt,
  });
  final String id;
  final String title;
  final String link;
  final String note;
  final int qty;

  /// new / quoted / listed / declined / accepted (server).
  final String status;
  final String reply;
  final String buyer;
  final String platform;
  final DateTime? createdAt;

  /// The customer accepted a price: the server refuses any change.
  bool get closed => status == 'accepted';
}

abstract interface class CareRepository {
  Future<List<ReturnCase>> returns();
  Future<List<ItemRequest>> requests();

  /// Answers in text only (no price: quoting sets what the customer pays and stays on the website), optionally
  /// declining the request.
  Future<ItemRequest> answer(String id, {required String reply, bool decline = false});
}
